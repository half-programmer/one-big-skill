import { pathToFileURL } from 'node:url'
import { resolve as classify } from './diagnostics.mjs'

const version = '1.0.0'
const maxBytes = 512 * 1024
const gitHubApi = 'https://api.github.com/repos/'
const allowedOwner = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/
const allowedRepository = /^[A-Za-z0-9_.-]{1,100}$/

function repositoryName(value) {
  if (typeof value !== 'string') throw new Error('INVALID_PUBLIC_REPOSITORY')
  const [owner, repository, extra] = value.split('/')
  if (extra !== undefined || !allowedOwner.test(owner) || typeof repository !== 'string' ||
      !allowedRepository.test(repository) || /^\.+$/.test(repository)) {
    throw new Error('INVALID_PUBLIC_REPOSITORY')
  }
  return owner + '/' + repository
}

function sourceUrl(value, repository, segment, expectedSuffix) {
  try {
    const url = new URL(value)
    const prefix = '/' + repository.toLowerCase() + '/' + segment + '/'
    if (url.origin !== 'https://github.com' || url.username || url.password || url.search || url.hash ||
        !url.pathname.toLowerCase().startsWith(prefix)) return null
    if (expectedSuffix !== undefined && decodeURIComponent(url.pathname.slice(prefix.length)) !== expectedSuffix) return null
    return url.href
  } catch {
    return null
  }
}

function releaseResult(value, repository) {
  const tag = value?.tag_name
  const publishedAt = value?.published_at
  const source = sourceUrl(value?.html_url, repository, 'releases/tag', tag)
  if (
    typeof tag !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._/+~-]{0,149}$/.test(tag) ||
    typeof publishedAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(publishedAt) ||
    !Number.isFinite(Date.parse(publishedAt)) || value.draft !== false || value.prerelease !== false || !source
  ) return null

  return { tag, published_at: publishedAt, source_url: source, scope: 'latest_published_release' }
}

function licenseResult(value, repository) {
  const spdx = value?.license?.spdx_id
  const fileSha = value?.sha
  const source = sourceUrl(value?.html_url, repository, 'blob')
  if (
    typeof spdx !== 'string' || !/^[A-Za-z0-9.+-]{1,80}$/.test(spdx) ||
    ['NOASSERTION', 'NONE', 'OTHER'].includes(spdx.toUpperCase()) ||
    typeof fileSha !== 'string' || !/^[a-f0-9]{40}$/i.test(fileSha) || !source
  ) return null

  return { spdx, file_sha: fileSha, source_url: source, scope: 'default_branch' }
}

async function boundedJson(response) {
  if (Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel()
    throw new Error('RESPONSE_TOO_LARGE')
  }
  if (!response.body) throw new Error('UNVERIFIED_RESPONSE')
  const chunks = []
  let total = 0
  for await (const chunk of response.body) {
    total += chunk.byteLength
    if (total > maxBytes) throw new Error('RESPONSE_TOO_LARGE')
    chunks.push(chunk)
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, total)))
}

function responseError(response) {
  if (response.status === 404) return 'NOT_FOUND_OR_NOT_PUBLIC'
  if (response.status === 429 || (response.status === 403 && (
    response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')
  ))) return 'RATE_LIMITED'
  if ([401, 403].includes(response.status)) return 'ACCESS_UNAVAILABLE'
  return 'UPSTREAM_UNAVAILABLE'
}

async function readComponent(repo, suffix, decode, fetcher, signal) {
  const source = gitHubApi + repo + '/' + suffix
  try {
    const response = await fetcher(source, {
      method: 'GET', credentials: 'omit', redirect: 'error', signal,
      headers: { accept: 'application/vnd.github+json', 'user-agent': 'one-big-skill-readonly/1.0.0' }
    })
    if (!response.ok) {
      const error = responseError(response)
      const retryAfter = response.headers.get('retry-after')
      await response.body?.cancel()
      return {
        error, api_url: source,
        ...(error === 'RATE_LIMITED' && /^\d{1,7}$/.test(retryAfter ?? '') ? { retry_after_s: Number(retryAfter) } : {})
      }
    }
    const result = decode(await boundedJson(response), repo)
    return result ? { ...result, api_url: source } : { error: 'UNVERIFIED_RESPONSE', api_url: source }
  } catch (error) {
    const code = error.message === 'RESPONSE_TOO_LARGE' ? 'RESPONSE_TOO_LARGE'
      : signal.aborted ? 'UPSTREAM_TIMEOUT'
      : (error instanceof SyntaxError || error.message === 'UNVERIFIED_RESPONSE') ? 'UNVERIFIED_RESPONSE'
      : 'UPSTREAM_UNAVAILABLE'
    return { error: code, api_url: source }
  }
}

export async function readRepoEvidence(value, fetcher = fetch) {
  const repository = repositoryName(value)
  const signal = AbortSignal.timeout(8_000)
  const [release, license] = await Promise.all([
    readComponent(repository, 'releases/latest', releaseResult, fetcher, signal),
    readComponent(repository, 'license', licenseResult, fetcher, signal)
  ])
  const verified = Number(!release.error) + Number(!license.error)
  return {
    schema_version: 1,
    version,
    task_id: 'repo_evidence',
    repository,
    checked_at: new Date().toISOString(),
    status: verified === 2 ? 'verified' : verified === 1 ? 'partial' : 'unavailable',
    public_repository_visibility: verified > 0 ? 'observed_public' : 'unknown',
    release,
    license
  }
}

const capabilityCards = {
  'repo-evidence': {
    task_id: 'repo_evidence', command: 'repo', input: 'owner/repo', access: 'public GitHub API; no credentials',
    output: 'Release tag, default-branch license, source URLs and observation time'
  },
  'mcp-diagnostics': {
    task_id: 'mcp_stdio_diagnostics', command: 'diagnose', input: 'observed-stage JSON', access: 'local lookup',
    output: 'One follow-up check from a bounded catalog'
  }
}

export function find(task) {
  if (typeof task !== 'string' || task.length > 80) throw new Error('INVALID_TASK_KEY')
  if (task === 'all') return { version, status: 'matches', matches: Object.values(capabilityCards) }
  const match = Object.hasOwn(capabilityCards, task) ? capabilityCards[task] : null
  return { version, status: match ? 'matches' : 'no_match', matches: match ? [match] : [] }
}

export function diagnose(observation) {
  return { ...classify(observation), version }
}

function help() {
  return { version, commands: [
    'repo OWNER/REPO',
    'find repo-evidence|mcp-diagnostics|all',
    'diagnose JSON',
    '--version'
  ] }
}

async function main(args) {
  if (args.length === 0 || args.length === 1 && args[0] === '--help') return help()
  if (args.length === 1 && args[0] === '--version') return { version }
  if (args.length !== 2) throw new Error('INVALID_ARGUMENTS')
  const [command, value] = args
  if (command === 'repo') return readRepoEvidence(value)
  if (command === 'find') return find(value)
  if (command === 'diagnose') {
    if (Buffer.byteLength(value, 'utf8') > 4096) throw new Error('INPUT_TOO_LARGE')
    let data
    try { data = JSON.parse(value) } catch { throw new Error('INVALID_JSON') }
    return diagnose(data)
  }
  throw new Error('UNKNOWN_COMMAND')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const result = await main(process.argv.slice(2))
    console.log(JSON.stringify(result, null, 2))
    if (['partial', 'unavailable'].includes(result.status)) process.exitCode = 2
  } catch (error) {
    console.log(JSON.stringify({ version, error: error.message }))
    process.exitCode = 1
  }
}
