import { api, useAction } from './hooks'

/** Clock in / out of the current shift (dispatchers on S-02, crew members on C-02). */
export const useClockIn = () => useAction(() => api.post('/schedule/clock-in'), { success: 'Đã vào ca' })
export const useClockOut = () => useAction(() => api.post('/schedule/clock-out'), { success: 'Đã ra ca' })
