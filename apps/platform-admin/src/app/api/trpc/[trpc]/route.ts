import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { appRouter } from '@ecommerce/api'
import { createTRPCContext, type TRPCContext } from '@ecommerce/api/lib/trpc-context'
import { type FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'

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
          }
        : undefined,
  })

export { handler as GET, handler as POST }