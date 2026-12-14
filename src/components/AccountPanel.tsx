import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Cloud, LogIn, LogOut, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { loadCloudWorkspace, saveCloudWorkspace, type CloudWorkspace, type WorkspaceData } from '../lib/workspaceSync'

const LOCAL_OWNER_KEY = 'meuritmo.workspace.owner.v1'

type Props = {
  localData: WorkspaceData
  onUseCloud: (data: WorkspaceData) => void
  isValidCloudData: (data: WorkspaceData) => boolean
}

export default function AccountPanel({ localData, onUseCloud, isValidCloudData }: Props) {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'signup' | 'recovery'>('login')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [cloudCandidate, setCloudCandidate] = useState<CloudWorkspace | null>(null)
  const [cloudLoaded, setCloudLoaded] = useState(false)
  const [cloudLoadFailed, setCloudLoadFailed] = useState(false)
  const [syncEnabled, setSyncEnabled] = useState(false)
  const [foreignLocalData, setForeignLocalData] = useState(false)
  const [localBackupDownloaded, setLocalBackupDownloaded] = useState(false)
  const [localBackupSnapshot, setLocalBackupSnapshot] = useState<string | null>(null)
  const [syncStatus, setSyncStatus] = useState('')
  const loadingUser = useRef<string | null>(null)
  const syncGeneration = useRef(0)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const cloudVersion = useRef<string | null>(null)

  useEffect(() => {
    if (!supabase) return
    let active = true

    const inspectSession = async (nextSession: Session | null) => {
      if (!active) return
      if (nextSession && loadingUser.current === nextSession.user.id) {
        setSession(nextSession)
        return
      }
      syncGeneration.current += 1
      const generation = syncGeneration.current
      setSession(nextSession)
      setCloudCandidate(null)
      setLocalBackupDownloaded(false)
      setLocalBackupSnapshot(null)
      cloudVersion.current = null
      setCloudLoaded(false)
      setCloudLoadFailed(false)
      setSyncEnabled(false)
      setSyncStatus('')
      if (!nextSession) {
        setForeignLocalData(false)
        loadingUser.current = null
        return
      }
      const userId = nextSession.user.id
      if (loadingUser.current === userId) return
      loadingUser.current = userId
      let previousOwner: string | null = null
      try { previousOwner = window.localStorage.getItem(LOCAL_OWNER_KEY) } catch { /* ignore unavailable local storage */ }
      setForeignLocalData(Boolean(previousOwner && previousOwner !== userId))
      try {
        const remote = await loadCloudWorkspace(userId)
        if (!active || syncGeneration.current !== generation || loadingUser.current !== userId) return
        setCloudCandidate(remote)
        cloudVersion.current = remote?.updatedAt ?? null
        setCloudLoaded(true)
      } catch {
        if (!active || syncGeneration.current !== generation || loadingUser.current !== userId) return
        setError('Não foi possível consultar a nuvem. Verifique a conexão e tente novamente.')
        setCloudLoadFailed(true)
        setCloudLoaded(true)
      }
    }

    void supabase.auth.getSession().then(({ data }) => inspectSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setMode('recovery')
      void inspectSession(nextSession)
    })

    return () => {
      active = false
      syncGeneration.current += 1
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session || !syncEnabled || !supabase) return
    const userId = session.user.id
    const generation = syncGeneration.current
    const timer = window.setTimeout(() => {
      if (generation !== syncGeneration.current) return
      setSyncStatus('Sincronizando…')
      const snapshot = localData
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(async () => {
          // Descarta gravações que ficaram na fila após troca de conta ou encerramento da sessão.
          if (generation !== syncGeneration.current) return
          const nextVersion = await saveCloudWorkspace(userId, snapshot, cloudVersion.current)
          if (generation !== syncGeneration.current) return
          cloudVersion.current = nextVersion
          setSyncStatus('Sincronizado com sua conta.')
        })
        .catch((cause: unknown) => {
          if (generation !== syncGeneration.current) return
          if (cause instanceof Error && cause.message.startsWith('CONFLICT:')) {
            setSyncEnabled(false)
            setCloudLoadFailed(true)
            setSyncStatus('Outro dispositivo atualizou seus dados. Atualize a leitura antes de continuar.')
          } else {
            setSyncStatus('Não foi possível sincronizar. Seus dados locais continuam preservados.')
          }
        })
    }, 800)
    return () => window.clearTimeout(timer)
  }, [localData, session, syncEnabled])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase || !email.trim() || !password) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'recovery') {
        const { error: updateError } = await supabase.auth.updateUser({ password })
        if (updateError) throw updateError
        setMessage('Senha atualizada com sucesso.')
        setMode('login')
      } else if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (authError) throw authError
        if (!data.session) {
          setMessage('Cadastro iniciado. Confira seu e-mail para confirmar a conta e depois entre no MeuRitmo.')
        } else {
          setMessage('Conta criada. Estamos preparando seus dados.')
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
        setMessage('Acesso realizado. Escolha como deseja iniciar a sincronização.')
      }
      setPassword('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível autenticar. Confira os dados e tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  const resetPassword = async () => {
    if (!supabase || !email.trim()) {
      setError('Informe seu e-mail para receber o link de recuperação.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      })
      if (resetError) throw resetError
      setMessage('Se o endereço estiver cadastrado, você receberá um e-mail com as instruções de recuperação.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível solicitar a recuperação agora.')
    } finally {
      setBusy(false)
    }
  }

  const markLocalOwner = (): boolean => {
    try {
      if (!session?.user.id) return false
      window.localStorage.setItem(LOCAL_OWNER_KEY, session.user.id)
      return true
    } catch {
      setError('O navegador não conseguiu registrar a conta deste dispositivo. A sincronização foi bloqueada para proteger seus dados.')
      return false
    }
  }

  const retryCloudLoad = async () => {
    if (!session) return
    setBusy(true)
    setError('')
    const userId = session.user.id
    try {
      const remote = await loadCloudWorkspace(userId)
      if (loadingUser.current !== userId) return
      setCloudCandidate(remote)
      cloudVersion.current = remote?.updatedAt ?? null
      setCloudLoadFailed(false)
      setCloudLoaded(true)
    } catch {
      if (loadingUser.current !== userId) return
      setError('A consulta ainda falhou. Seus dados locais não foram enviados.')
    } finally {
      setBusy(false)
    }
  }

  const downloadLocalBackup = () => {
    try {
      const snapshot = JSON.stringify(localData)
      const backup = { app: 'MeuRitmo', version: 1, exportedAt: new Date().toISOString(), data: localData }
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `meuritmo-backup-antes-da-troca-de-conta-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setLocalBackupDownloaded(true)
      setLocalBackupSnapshot(snapshot)
      setMessage('Backup local baixado. Guarde o arquivo em local seguro antes de continuar.')
      setError('')
    } catch {
      setError('Não foi possível baixar o backup. Seus dados locais foram mantidos; tente novamente antes de trocar de conta.')
    }
  }

  const keepLocal = () => {
    setError('')
    if (!markLocalOwner()) return
    setSyncEnabled(true)
    setSyncStatus('Preparando envio dos dados deste dispositivo…')
  }

  const useCloud = () => {
    if (!cloudCandidate) return
    if (foreignLocalData && (!localBackupDownloaded || localBackupSnapshot !== JSON.stringify(localData))) {
      setError('Os dados locais mudaram desde o último backup. Baixe uma cópia atualizada antes de continuar.')
      return
    }
    if (!isValidCloudData(cloudCandidate.data)) {
      setError('Os dados encontrados na nuvem não têm o formato esperado. Escolha os dados deste dispositivo ou restaure um backup válido.')
      return
    }
    if (!markLocalOwner()) return
    onUseCloud(cloudCandidate.data)
    setError('')
    setSyncEnabled(true)
    setSyncStatus('Carregando os dados da nuvem…')
  }

  const startEmptyWorkspace = () => {
    if (foreignLocalData && (!localBackupDownloaded || localBackupSnapshot !== JSON.stringify(localData))) {
      setError('Os dados locais mudaram desde o último backup. Baixe uma cópia atualizada antes de continuar.')
      return
    }
    if (!markLocalOwner()) return
    cloudVersion.current = null
    onUseCloud({ tasks: [], wellness: {} })
    setError('')
    setSyncEnabled(true)
    setSyncStatus('Preparando seu espaço de trabalho vazio…')
  }

  const signOut = async () => {
    if (!supabase) return
    setBusy(true)
    syncGeneration.current += 1
    setSyncEnabled(false)
    try {
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) throw signOutError
      setMessage('Você saiu da conta. Os dados já salvos neste navegador permanecem no dispositivo.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível sair da conta.')
    } finally {
      setBusy(false)
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    return <article className="account-card">
      <div className="account-heading"><ShieldCheck size={17}/><b>Conta e sincronização</b></div>
      <p>Configure a URL e a chave pública do Supabase no arquivo .env.local para ativar o acesso à conta.</p>
      <small>Nunca use a chave service_role no navegador ou no repositório.</small>
    </article>
  }

  return <article className="account-card">
    <div className="account-heading"><Cloud size={17}/><b>Conta e sincronização</b></div>
    {session && mode !== 'recovery' ? <>
      <p className="account-email">Conectado como <strong>{session.user.email}</strong></p>
      {foreignLocalData && cloudLoaded && !cloudLoadFailed && <div className="sync-choice"><p>Antes de substituir os dados deste navegador, baixe uma cópia de segurança. Ela poderá ser restaurada depois, se necessário.</p><button type="button" onClick={downloadLocalBackup}><ShieldCheck size={14}/> {localBackupDownloaded ? 'Baixar backup novamente' : 'Baixar backup dos dados locais'}</button>{localBackupDownloaded && <small>Backup baixado nesta sessão. Agora você pode escolher os dados da conta.</small>}</div>}
      {cloudLoadFailed && <div className="sync-choice"><p>A leitura da nuvem falhou. Por segurança, não enviaremos dados locais até confirmar o estado da conta.</p><button type="button" onClick={retryCloudLoad} disabled={busy}><RefreshCw size={14}/> Tentar novamente</button></div>}
      {cloudLoaded && !cloudLoadFailed && !syncEnabled && (foreignLocalData
        ? <div className="sync-choice">
            <p>Este navegador contém dados associados a outra conta. Por segurança, não vamos enviá-los para esta conta.</p>
            {cloudCandidate
              ? <button type="button" onClick={useCloud} disabled={busy}><Cloud size={14}/> Usar dados desta conta</button>
              : <button type="button" onClick={startEmptyWorkspace} disabled={busy}><Cloud size={14}/> Começar com um espaço vazio</button>}
          </div>
        : cloudCandidate
          ? <div className="sync-choice">
              <p>Encontramos dados associados a esta conta. Escolha qual conjunto deseja manter para evitar substituir informações sem confirmação.</p>
              <button type="button" onClick={useCloud} disabled={busy}><Cloud size={14}/> Usar dados da nuvem</button>
              <button type="button" className="secondary-action" onClick={keepLocal} disabled={busy}><RefreshCw size={14}/> Manter dados deste dispositivo</button>
            </div>
          : <div className="sync-choice">
              <p>Esta conta ainda não tem um espaço de trabalho na nuvem.</p>
              <button type="button" onClick={keepLocal}><Cloud size={14}/> Enviar meus dados para a nuvem</button>
            </div>
      )}
      {syncEnabled && <p className="sync-status" role="status">{syncStatus || 'Sincronização ativada.'}</p>}
      <button type="button" className="account-logout" onClick={signOut} disabled={busy}><LogOut size={14}/> Sair da conta</button>
      <small>Ao sair, os dados sincronizados permanecem na sua conta e a cópia local permanece neste dispositivo.</small>
    </> : <>
      <p>Acesse sua conta para guardar tarefas e check-ins e continuar em outros dispositivos.</p>
      <form className="account-form" onSubmit={submit}>
        {mode !== 'recovery' && <label>E-mail<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="voce@exemplo.com" required/></label>}
        <label>{mode === 'recovery' ? 'Nova senha' : 'Senha'}<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} value={password} onChange={event => setPassword(event.target.value)} placeholder="Mínimo de 8 caracteres" required/></label>
        <button type="submit" disabled={busy || (mode !== 'recovery' && !email.trim()) || password.length < 8}>{mode === 'signup' ? <UserPlus size={14}/> : <LogIn size={14}/>} {busy ? 'Aguarde…' : mode === 'signup' ? 'Criar conta' : mode === 'recovery' ? 'Salvar nova senha' : 'Entrar'}</button>
      </form>
      <div className="account-links">
        {mode !== 'recovery' && <button type="button" onClick={() => {setMode(mode === 'login' ? 'signup' : 'login');setError('');setMessage('')}}>{mode === 'login' ? 'Criar uma conta' : 'Já tenho uma conta'}</button>}
        {mode === 'login' && <button type="button" onClick={resetPassword} disabled={busy}>Esqueci minha senha</button>}
      </div>
    </>}
    {message && <p className="account-message" role="status">{message}</p>}
    {error && <p className="account-error" role="alert">{error}</p>}
  </article>
}
