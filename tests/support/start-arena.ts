import type { FullConfig } from '@playwright/test'
import { createServer } from 'vite'

export default async function startArena(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL
  if (!baseURL) throw new Error('The arena test requires a base URL')

  const { hostname, port } = new URL(baseURL)
  const server = await createServer({
    cacheDir: 'node_modules/.vite-playwright',
    server: { host: hostname, port: Number(port), strictPort: true },
  })

  try {
    await server.listen()
  } catch (error) {
    await server.close()
    throw error
  }

  return () => server.close()
}
