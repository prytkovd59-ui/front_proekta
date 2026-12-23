import { api } from './api'
export async function getDictionaries() {
  const [equipment, priorities] = await Promise.all([
    api('equipment?order=inventory_number'),
    api('priorities?order=rank'),
  ])
  return { equipment, priorities }
}
