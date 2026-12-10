import { isSupabaseConfigured, supabase } from './supabase'

/** Dados pessoais sincronizados entre os dispositivos da mesma conta. */
export type WorkspaceData = {
  tasks: unknown[]
  wellness: Record<string, unknown>
}

export type CloudWorkspace = {
  data: WorkspaceData
  updatedAt: string
}

export async function loadCloudWorkspace(userId: string): Promise<CloudWorkspace | null> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('O Supabase ainda não está configurado neste ambiente.')
  }
  if (!userId) throw new Error('É necessário estar autenticado para carregar os dados.')

  const { data, error } = await supabase
    .from('user_workspaces')
    .select('data, updated_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  return data
    ? { data: data.data as WorkspaceData, updatedAt: data.updated_at }
    : null
}

/**
 * Grava com controle otimista de versão. Se outro dispositivo alterar o
 * documento desde a última leitura, a atualização é recusada para evitar
 * sobrescrever silenciosamente dados mais recentes.
 */
export async function saveCloudWorkspace(
  userId: string,
  workspace: WorkspaceData,
  expectedUpdatedAt: string | null,
): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('O Supabase ainda não está configurado neste ambiente.')
  }
  if (!userId) throw new Error('É necessário estar autenticado para salvar os dados.')

  const previousTime = expectedUpdatedAt ? new Date(expectedUpdatedAt).getTime() : 0
  const updatedAt = new Date(Math.max(Date.now(), previousTime + 1)).toISOString()

  if (expectedUpdatedAt) {
    const { data, error } = await supabase
      .from('user_workspaces')
      .update({ data: workspace, updated_at: updatedAt })
      .eq('user_id', userId)
      .eq('updated_at', expectedUpdatedAt)
      .select('updated_at')
      .maybeSingle()

    if (error) throw error
    if (!data) throw new Error('CONFLICT: o espaço de trabalho foi alterado em outro dispositivo.')
    return data.updated_at
  }

  const { data, error } = await supabase
    .from('user_workspaces')
    .insert({ user_id: userId, data: workspace, updated_at: updatedAt })
    .select('updated_at')
    .single()

  if (error) {
    if (error.code === '23505') {
      throw new Error('CONFLICT: outro dispositivo criou o espaço de trabalho primeiro.')
    }
    throw error
  }
  return data.updated_at
}
