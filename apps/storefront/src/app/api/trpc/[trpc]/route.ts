import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { appRouter } from '@ecommerce/api'
import { createTRPCContext } from '@ecommerce/api'
import { type TRPCContext } from '@ecommerce/api/lib/trpc-context'
import { type FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'

// Adapter function to convert fetch context to Next.js-like req/res for context
async function createFetchContext(opts: FetchCreateContextFnOptions): Promise<TRPCContext> {
  const { req } = opts

  const mockReq = {
    headers: Object.fromEntries(req.headers.entries()),
    url: req.url,
    method: req.method,
  } as any

  const mockRes = {
    setHeader: () => {},
    getHeader: () => undefined,
  } as any

  return createTRPCContext({ req: mockReq, res: mockRes })
}

const handler = (req: Request) =>
  fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: createFetchContext,
    onError:
      process.env.NODE_ENV === 'development'
        ? ({ path, error }) => {
            console.error(`❌ tRPC failed on ${path ?? '<no-path>'}: ${error.message}`)
            if ((error as any)?.stack) {
              console.error((error as any).stack)
            }
            // Log full error object for better debugging
            try {
              console.error('[tRPC error object]', error)
            } catch {}
          }
        : undefined,
  })

export { handler as GET, handler as POST }