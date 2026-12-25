import { lookup } from 'node:dns/promises'
import { isIPv4 } from 'node:net'
import { request } from 'node:https'
import { Readable } from 'node:stream'
import { sensitive, digest, get, readBytes, publicReview, requireThat, text, version } from './net.mjs'

export function publicUrl(value) {
  requireThat(typeof value==='string' && value.length<=512 &&
    /^https:\/\/(?:[a-z0-9][\w-]*\.)+[a-z]{2,}(?:\/[a-z0-9./_~+-]*)?$/i.test(value) &&
    !sensitive(value) && !value.includes('..') && !/\.(?:local|internal|home|localhost|lan|arpa)(?:\/|$)/i.test(value),
    'PUBLIC_HTTPS_ONLY')
  return new URL(value).href
}

const excluded = /^(?:0|10|127|22[4-9]|23\d|24\d|25[0-5])\.|^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^169\.254\.|^172\.(?:1[6-9]|2\d|3[01])\.|^192\.(?:0\.|88\.99\.|168\.)|^198\.(?:1[89]\.|51\.100\.)|^203\.0\.113\./

export async function guardPublic(host,resolve=lookup) {
  const values=await resolve(host,{family:4,all:true})
  requireThat(values.length && values.every(r=>isIPv4(r.address)&&!excluded.test(r.address)),'NON_PUBLIC_ADDRESS')
  return values[0].address
}

// Resolve once, pin the socket to that public address, keep the original TLS server name.
// Do not forward cookies, environment credentials or redirects to a discovered endpoint.
async function publicRequest(input,{signal,headers}) {
  const url=new URL(publicUrl(input))
  const address=await guardPublic(url.hostname)
  return new Promise((resolve,reject)=>{
    const req=request(url,{method:'GET',signal,agent:false,family:4,
      lookup:(_host,_opts,done)=>done(null,address,4),headers:{...headers,'accept-encoding':'identity'}},res=>{
      const empty=[204,205,304].includes(res.statusCode)
      if (empty) res.resume()
      resolve(new Response(empty?null:Readable.toWeb(res),{status:res.statusCode,headers:res.headers}))
    })
    req.on('error',reject)
    req.end()
  })
}

async function direct(url,{transport=publicRequest,signal}={}) {
  const timeout=AbortSignal.timeout(14000)
  const response=await transport(url,{method:'GET',redirect:'error',credentials:'omit',
    signal:signal?AbortSignal.any([timeout,signal]):timeout,headers:{accept:'text/html,text/plain,text/markdown','user-agent':'OneBigSkill/'+version+' (+https://github.com/half-programmer/one-big-skill)'}})
  const bytes=await readBytes(response,2*1024*1024)
  const type=response.headers.get('content-type')??''
  requireThat(/^text\/(plain|html|markdown)(?:;|$)/i.test(type),'UNSUPPORTED_CONTENT')
  let raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  const title=plain(raw.match(/<title[^>]*>([^<]{1,300})<\/title>/i)?.[1])
  requireThat(!/just a moment|verify you are human|access denied|security check|captcha/i.test(title),'UNVERIFIED_PAGE')
  if (/^text\/html/i.test(type)) {
    raw=raw.replace(/<(script|style|svg|noscript|template|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
  }
  const content=plain(raw,32000)
  requireThat(content.length>=32,'UNVERIFIED_PAGE')
  return {route:'direct',url,status:'read',title,untrusted:true,content,truncated:content.length===32000||raw.length>96000,
    source_sha256:digest(bytes),content_sha256:digest(content)}
}

function plain(s,n=2000) {
  return text(s,n*3).replace(/<[^>]{0,500}>/g,' ').replace(/&amp;/g,'&').replace(/&#x27;/g,"'")
    .replace(/&quot;/g,'"').replace(/\s+/g,' ').trim().slice(0,n)
}
export async function readDecisionPages(refs,input_sha256,{transport,approval}) {
  requireThat(Array.isArray(refs) && refs.length>=2 && refs.length<=5,'INVALID_DECISION')
  const urls=refs.map(publicUrl)
  const preview=publicReview('decision',{input_sha256},urls,approval)
  if (preview) return preview
  return Promise.allSettled(urls.map(url=>direct(url,{transport})))
}

export async function readSource(ref,{fetcher,signal,transport,approval}={}) {
  if (typeof ref==='string' && ref.startsWith('https://')) {
    const url=publicUrl(ref)
    return publicReview('read',{},[url],approval) ?? direct(url,{signal,transport})
  }
  requireThat(typeof ref==='string' && /^hn:\d{1,12}$/.test(ref),'INVALID_SOURCE')
  const id=ref.slice(3)
  const url='https://hn.algolia.com/api/v1/items/'+id
  const preview=publicReview('read',{ref},[url],approval)
  if (preview) return preview
  const story=await get(url,{fetcher:fetcher??fetch,signal,limit:4*1024*1024})
  requireThat(story?.type==='story' && String(story.id)===id && plain(story.title),'UNVERIFIED_STORY')
  const comments=(Array.isArray(story.children)?story.children:[]).slice(0,10).map(r=>plain(r?.text,700)).filter(Boolean)
  const content=[plain(story.text),...comments].filter(Boolean).join('\n\n')
  requireThat(content,'EMPTY_RESPONSE')
  return {status:'read',title:plain(story.title),url:'https://news.ycombinator.com/item?id='+id,
    content,content_sha256:digest(content),untrusted:true}
}
