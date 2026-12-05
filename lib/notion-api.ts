import { NotionAPI } from 'notion-client'

// The SDK uses its fixed HTTPS origin. Do not send a workspace token here.
export const notion = new NotionAPI({
  ofetchOptions: { retry: 0, timeout: 3500, redirect: 'error' }
})
