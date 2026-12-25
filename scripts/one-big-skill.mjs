import { existsSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { version, requireThat, failure, safeCode } from './net.mjs'
import { lookup, compareFiles } from './local.mjs'
import { decision, workflow } from './workflow.mjs'
import { readSource } from './reach.mjs'
import { discover } from './catalog.mjs'
import { inspectSkill, prepareSkill } from './skill.mjs'
import { readRepoEvidence, find, diagnose } from './legacy.mjs'

export { readRepoEvidence, find, diagnose, lookup, compareFiles, decision, workflow,
  readSource, discover, inspectSkill, prepareSkill }

const usage = [
  'Public reads preview locally (exit 3). Review recipients and inputs. If authorized, repeat with --allow-public REVIEW_ID.',
  'discover skills|tools|community|web|papers "public keywords" [PROVIDER|all]  (one provider by default)',
  'brief "public keywords"  (explicit multi-source research list in the working directory)',
  'decision INPUT.json  (check public source fragments and save a one-page recommendation)',
  'status|resume RUN_ID',
  'inspect OWNER/REPO/SKILL [path/to/SKILL.md]  or  inspect claw:OWNER/SKILL',
  'prepare PIN [--save]  (untrusted instruction text only, no execution)',
  'read PUBLIC_HTTPS_URL|hn:ITEM_ID',
  'lookup FILE "words"  or  compare-files ORIGINAL COPY  (local .txt, .csv, .md)',
  'repo OWNER/REPO  or  find repo-evidence|mcp-diagnostics|all  or  diagnose JSON',
  'Agent Reach, MCP execution and agent delegation require separately approved host tools.',
  '--help  or  --version'
]

function parse(json) {
  requireThat(typeof json==='string' && Buffer.byteLength(json)<=4096,'INPUT_TOO_LARGE')
  try { return JSON.parse(json) } catch { throw failure('INVALID_JSON') }
}

export async function main(args) {
  const cmd=args[0]
  if (['reach','mcp','docs','serve','agent'].includes(cmd)) throw failure('HOST_TOOL_REQUIRED')
  let approval
  if (args.includes('--allow-public')) {
    requireThat(['discover','brief','resume','decision','read','repo','inspect','prepare'].includes(cmd) &&
      args.indexOf('--allow-public')===args.length-2 && /^[a-f0-9]{64}$/.test(args.at(-1)),'INVALID_PUBLIC_REVIEW')
    approval=args.at(-1)
    args=args.slice(0,-2)
  }
  const [,a,b,c]=args
  const exact=n=>requireThat(args.length===n,'INVALID_ARGUMENTS')
  if(cmd===undefined || cmd==='--help') {requireThat(args.length<=1,'INVALID_ARGUMENTS');return {version,commands:usage}}
  if(cmd==='--version') {exact(1);return {version}}
  if(cmd==='discover') {
    exact(c===undefined?3:4)
    return discover(a,b,{approval,providers:c===undefined?undefined:c==='all'?'all':[c]})
  }
  if(cmd==='inspect') {exact(b===undefined?2:3);return inspectSkill(a,{path:b,approval})}
  if(cmd==='prepare') {exact(b==='--save'?3:2);return prepareSkill(a,{save:b==='--save',approval})}
  if(cmd==='lookup') {exact(3);return lookup(a,b)}
  if(cmd==='compare-files') {exact(3);return compareFiles(a,b)}
  exact(2)
  if(cmd==='decision') return decision(a,{approval})
  if(cmd==='read') return readSource(a,{approval})
  if(['brief','status','resume'].includes(cmd)) return workflow(cmd,a,{approval})
  if(cmd==='repo') return readRepoEvidence(a,undefined,approval)
  if(cmd==='find') return find(a)
  if(cmd==='diagnose') return diagnose(parse(a))
  throw failure('UNKNOWN_COMMAND')
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1])===realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const result=await main(process.argv.slice(2))
    console.log(JSON.stringify({version,...result},null,2))
    if (result.status==='preview') process.exitCode=3
    if (['partial','unavailable','failed','mismatch','blocked','incomplete','changed','interrupted'].includes(result.status)) process.exitCode=2
  } catch (e) {
    const code=['INVALID_PUBLIC_REPOSITORY','INVALID_INPUT','INVALID_TASK_KEY'].includes(e.message)?e.message:
      e.code==='ENOENT'?'FILE_NOT_FOUND':safeCode(e)
    const print=process.argv[2]==='serve'?console.error:console.log
    print(JSON.stringify({version,error:code,...(e.retry_after_s!=null?{retry_after_s:e.retry_after_s}:{})}))
    process.exitCode=1
  }
}
