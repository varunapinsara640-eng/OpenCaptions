import { startStdioServer } from './mcp'

startStdioServer().catch((e: unknown) => {
  process.stderr.write(`Dcaption AI-mcp: ${e instanceof Error ? e.stack : String(e)}\n`)
  process.exit(1)
})
