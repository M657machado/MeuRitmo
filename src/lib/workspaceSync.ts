import { isSupabaseConfigured, supabase } from './supabase'

/** Dados pessoais sincronizados entre os dispositivos da mesma conta. */
export type WorkspaceData = {
  tasks: unknown[]
  wellness: Record<string, unknown>
}

export async function loadCloudWorkspace(userId: string): Promise<WorkspaceData | null> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('O Supabase ainda não está configurado neste ambiente.')
  }
  if (!userId) throw new Error('É necessário estar autenticado para carregar os dados.')

  const { data, error } = await supabase
    .from('user_workspaces')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  return (data?.data as WorkspaceData | undefined) ?? null
}

export async function saveCloudWorkspace(userId: string, workspace: WorkspaceData): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('O Supabase ainda não está configurado neste ambiente.')
  }
  if (!userId) throw new Error('É necessário estar autenticado para salvar os dados.')

  const { error } = await supabase.from('user_workspaces').upsert(
    {
      user_id: userId,
      data: workspace,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )

  if (error) throw error
}
