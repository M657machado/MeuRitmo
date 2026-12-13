import { useState } from 'react'
import { Brain, Check, ChevronDown, ChevronUp, LoaderCircle, Mic, Sparkles, Volume2, WandSparkles } from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export type AIPlanStep = {
  title: string
  estimatedMinutes: number
  gentleTip: string
  category: string
  priority: 'Alta' | 'Normal' | 'Baixa'
  whyFirst: string
}

type AIPlan = {
  calmMessage: string
  firstStepPrompt: string
  steps: AIPlanStep[]
}

type Props = {
  onAddSteps: (steps: AIPlanStep[]) => void
}

type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
}

const speechRecognition = () => {
  const browser = window as unknown as {
    SpeechRecognition?: new () => Recognition
    webkitSpeechRecognition?: new () => Recognition
  }
  return browser.SpeechRecognition || browser.webkitSpeechRecognition
}

const energyOptions = [
  { value: 'low', label: 'Estou com pouca energia' },
  { value: 'normal', label: 'Minha energia está razoável' },
  { value: 'urgent', label: 'Tenho algo urgente para resolver' },
] as const

export default function AIOrganizer({ onAddSteps }: Props) {
  const [open, setOpen] = useState(false)
  const [story, setStory] = useState('')
  const [energy, setEnergy] = useState<(typeof energyOptions)[number]['value']>('normal')
  const [plan, setPlan] = useState<AIPlan | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceMessage, setVoiceMessage] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const dictate = () => {
    const Constructor = speechRecognition()
    if (!Constructor) {
      setVoiceMessage('Ditado por voz não disponível neste navegador. Você pode escrever seu relato.')
      return
    }
    const recognition = new Constructor()
    recognition.lang = 'pt-BR'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = event => {
      const transcript = Array.from(event.results).map(result => result[0].transcript).join(' ').trim()
      if (transcript) setStory(current => ((current ? current + ' ' : '') + transcript).slice(0, 4000))
      setVoiceMessage('Confira o texto reconhecido. Você pode editar antes de organizar.')
    }
    recognition.onerror = () => {
      setListening(false)
      setVoiceMessage('Não foi possível captar sua fala. Confira a permissão do microfone.')
    }
    recognition.onend = () => setListening(false)
    try {
      setListening(true)
      setVoiceMessage('Estou ouvindo… fale naturalmente.')
      recognition.start()
    } catch {
      setListening(false)
      setVoiceMessage('Não foi possível iniciar o microfone.')
    }
  }

  const organize = async () => {
    if (!story.trim() || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    setPlan(null)
    setSelected([])
    try {
      if (!isSupabaseConfigured || !supabase) {
        throw new Error('A organização inteligente ainda não está configurada neste ambiente.')
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !sessionData.session) {
        throw new Error('Entre na sua conta para usar a organização inteligente.')
      }
      const { data, error: functionError } = await supabase.functions.invoke('organize', {
        body: { text: story.trim(), energyLevel: energy },
      })
      if (functionError) {
        const message = typeof data?.error === 'string' ? data.error : functionError.message
        throw new Error(message || 'Não foi possível organizar seu relato.')
      }
      if (!data || !Array.isArray(data.steps) || data.steps.length === 0) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'A IA não retornou etapas válidas.')
      }
      const safePlan: AIPlan = {
        calmMessage: typeof data.calmMessage === 'string' ? data.calmMessage : 'Vamos por partes. Você não precisa resolver tudo agora.',
        firstStepPrompt: typeof data.firstStepPrompt === 'string' ? data.firstStepPrompt : 'Escolha apenas o primeiro passo.',
        steps: data.steps.slice(0, 5).map((step: Record<string, unknown>) => ({
          title: String(step.title || '').slice(0, 180),
          estimatedMinutes: Math.max(2, Math.min(15, Number(step.estimatedMinutes) || 5)),
          gentleTip: String(step.gentleTip || ''),
          category: String(step.category || 'Pessoal'),
          priority: (['Alta', 'Normal', 'Baixa'].includes(String(step.priority)) ? String(step.priority) : 'Normal') as AIPlanStep['priority'],
          whyFirst: String(step.whyFirst || ''),
        })).filter((step: AIPlanStep) => step.title.trim()),
      }
      if (!safePlan.steps.length) throw new Error('A IA não conseguiu identificar ações claras. Tente acrescentar um pouco mais de contexto.')
      setPlan(safePlan)
      setSelected(safePlan.steps.map((_, index) => index))
      setNotice('Revise as etapas. Você decide o que entra na sua rotina.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível organizar seu relato agora.')
    } finally {
      setBusy(false)
    }
  }

  const addSelected = () => {
    if (!plan || selected.length === 0) return
    onAddSteps(plan.steps.filter((_, index) => selected.includes(index)))
    setNotice('Etapas adicionadas à sua lista de tarefas.')
    setPlan(null)
    setStory('')
    setSelected([])
  }

  return <section className="ai-organizer card">
    <button type="button" className="ai-organizer-toggle" onClick={() => setOpen(value => !value)} aria-expanded={open}>
      <span className="ai-organizer-icon"><Brain size={20}/></span>
      <span className="ai-organizer-heading"><span className="eyebrow">SEU ESPAÇO DE ACOLHIMENTO</span><strong>Está tudo meio misturado na cabeça?</strong><small>Desabafe livremente. A IA ajuda a transformar isso em pequenos passos.</small></span>
      {open ? <ChevronUp size={19}/> : <ChevronDown size={19}/>}
    </button>
    {open && <div className="ai-organizer-body">
      <label className="ai-story-label" htmlFor="ai-story">Escreva como vier. Não precisa organizar as ideias antes.</label>
      <textarea id="ai-story" value={story} onChange={event => { setStory(event.target.value); setPlan(null); setError(''); setNotice('') }} maxLength={4000} rows={5} placeholder="Ex.: Estou com muita coisa acumulada. Preciso resolver contas, arrumar a casa, responder mensagens e ainda estou preocupada com uma consulta..." aria-describedby="ai-story-count ai-voice-status" />
      <div className="ai-input-meta">
        <small id="ai-story-count">{story.length}/4.000 caracteres</small>
        <small>Compartilhe apenas o que se sentir confortável em enviar.</small>
      </div>
      <div className="ai-voice-row">
        <button type="button" className={listening ? 'ai-mic-button listening' : 'ai-mic-button'} onClick={dictate} disabled={busy || listening} aria-pressed={listening}>
          <Mic size={15}/>{listening ? 'Ouvindo…' : 'Ditar relato'}
        </button>
        {voiceMessage && <span id="ai-voice-status" role="status" aria-live="polite"><Volume2 size={13}/>{voiceMessage}</span>}
      </div>
      <div className="ai-organizer-controls">
        <label>Como está sua energia?
          <select value={energy} onChange={event => setEnergy(event.target.value as typeof energy)}>
            {energyOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <button type="button" onClick={organize} disabled={!story.trim() || busy}>
          {busy ? <LoaderCircle size={16} className="spin"/> : <WandSparkles size={16}/>}
          {busy ? 'Organizando…' : 'Organizar com IA'}
        </button>
      </div>
      {error && <p className="ai-organizer-error" role="alert">{error}</p>}
      {notice && <p className="ai-organizer-notice" role="status">{notice}</p>}
      {plan && <div className="ai-plan">
        <div className="ai-calm"><Sparkles size={17}/><p>{plan.calmMessage}</p></div>
        <h3>Vamos por partes</h3>
        <p className="ai-first-prompt">{plan.firstStepPrompt}</p>
        <div className="ai-step-list">
          {plan.steps.map((step, index) => <label className="ai-step" key={index}>
            <input type="checkbox" checked={selected.includes(index)} onChange={event => setSelected(current => event.target.checked ? [...current, index] : current.filter(item => item !== index))}/>
            <span className="ai-step-content">
              <strong>{index + 1}. {step.title}</strong>
              <small>{step.estimatedMinutes} min · {step.category} · prioridade {step.priority.toLowerCase()}</small>
              {step.whyFirst && <span>{step.whyFirst}</span>}
              {step.gentleTip && <em>Dica gentil: {step.gentleTip}</em>}
            </span>
          </label>)}
        </div>
        <button type="button" className="ai-add-steps" onClick={addSelected} disabled={!selected.length}><Check size={16}/> Adicionar {selected.length} {selected.length === 1 ? 'etapa' : 'etapas'} às minhas tarefas</button>
      </div>}
      <small className="ai-privacy-note">Seu relato é enviado ao serviço de IA configurado no Supabase e não é salvo no histórico do MeuRitmo. Evite incluir senhas ou dados pessoais sensíveis.</small>
    </div>}
  </section>
}
