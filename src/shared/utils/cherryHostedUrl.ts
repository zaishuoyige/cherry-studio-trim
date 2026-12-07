const cherryDomains = [
  'cherry-ai.com',
  'cherryai.com',
  'cherryai.com.cn',
  'cherryin.ai',
  'cherryin.dev',
  'cherryin.net'
]

export function isCherryHostedUrl(input: string | URL): boolean {
  const url = typeof input === 'string' ? URL.parse(input) : input
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) return false
  const hostname = url.hostname.replace(/\.$/, '').toLowerCase()
  return cherryDomains.some((domain) => hostname === domain || hostname.endsWith('.' + domain))
}
