import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useToast } from '@/shared/ui/toast'
import { api, errorMessage } from './http'

/** GET `path`, cached under `key`. `live` polls every 2 s (map, queues, mission screens). */
export function useApi<T>(key: QueryKey, path: string | null, opts: { live?: boolean | number; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: key,
    queryFn: () => api.get<T>(path!),
    enabled: path !== null && opts.enabled !== false,
    refetchInterval: opts.live ? (typeof opts.live === 'number' ? opts.live : 2000) : false,
  })
}

type ActionOpts<R> = {
  /** Query keys (prefixes) to refetch after success. Everything is refetched if omitted. */
  invalidate?: QueryKey[]
  success?: string | ((r: R) => string)
  onSuccess?: (r: R) => void
}

/** A write action with a success toast, an error toast and cache refresh. */
export function useAction<V = void, R = unknown>(fn: (v: V) => Promise<R>, opts: ActionOpts<R> = {}) {
  const client = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (r) => {
      if (opts.invalidate) await Promise.all(opts.invalidate.map((k) => client.invalidateQueries({ queryKey: k })))
      else await client.invalidateQueries()
      if (opts.success) toast(typeof opts.success === 'string' ? opts.success : opts.success(r))
      opts.onSuccess?.(r)
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  })
}

export { api }
