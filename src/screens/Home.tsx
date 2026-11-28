import { Icon } from '../ui/components'

export function Home({ onStart, resumable, onResume }: { onStart: () => void; resumable: boolean; onResume: () => void }) {
  return (
    <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:pt-14">
      <section className="animate-rise">
        <p className="eyebrow text-jade">Voice-first form completion · Kannada · Hindi · English</p>
        <h1 className="mt-4 text-[2.6rem] leading-[1.05] font-semibold text-ink sm:text-6xl">
          Every document should be a <em className="font-normal text-jade italic">conversation.</em>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ink-2">
          Vaani helps you complete complicated application forms by speaking naturally. It asks one question at a time, understands mixed-language
          answers, lets you correct anything by voice, and gives you a finished PDF only after you confirm it.
        </p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-1 text-ink-3">
          <span lang="kn" className="text-lg">ಪ್ರತಿ ದಾಖಲೆಯೂ ಒಂದು ಸಂಭಾಷಣೆ</span>
          <span lang="hi" className="text-lg">हर दस्तावेज़ एक बातचीत</span>
        </div>
        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <button className="btn btn-primary text-lg" onClick={onStart} data-testid="start">
            {Icon.mic('size-5')} Start a scholarship application
          </button>
          {resumable && (
            <button className="btn btn-secondary" onClick={onResume} data-testid="resume">
              Resume where you left off {Icon.arrow()}
            </button>
          )}
        </div>
        <p className="mt-4 text-sm text-ink-3">Uses a fictional sample form. Nothing is submitted anywhere.</p>
      </section>

      <section aria-label="How a conversation fills the form" className="relative">
        <Illustration />
      </section>

      <section className="lg:col-span-2">
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            ['Speak naturally', 'Answer in Kannada, Hindi, English, or a mix: "Mere papa farmer hain, income assi hazaar."'],
            ['Vaani understands', 'One answer can fill several fields. Unclear numbers and dates are confirmed, never guessed.'],
            ['Review, then download', 'Correct anything by saying "actually, change…". Critical values need your explicit OK before the PDF.'],
          ].map(([t, d], i) => (
            <li key={t} className="card p-5">
              <span className="font-display text-3xl text-jade/80">{i + 1}</span>
              <h2 className="mt-2 text-lg font-semibold">{t}</h2>
              <p className="mt-1 text-[15px] text-ink-2">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-card/60 p-5 text-[15px] text-ink-2">
          <span className="mt-0.5 text-jade">{Icon.lock()}</span>
          <p>
            <strong className="text-ink">Privacy, plainly:</strong> your answers stay in this browser until you clear them, and Vaani never records or
            stores audio. Voice recognition is done by your browser's speech service. In Chrome that means your audio goes to Google, so Vaani asks
            before turning the microphone on. You can type instead at any time.
          </p>
        </div>
      </section>
    </div>
  )
}

function Illustration() {
  return (
    <div className="relative mx-auto max-w-md" aria-hidden>
      <div className="card rotate-[-1.5deg] p-6">
        <p className="eyebrow text-marigold">Sample application</p>
        <p className="mt-1 font-display text-xl font-semibold">Vidya Scholarship</p>
        <div className="mt-5 space-y-3">
          {[
            ['Full name', 'Ananya Rao', 'ok'],
            ['Course', 'B.Com · 2nd year', 'ok'],
            ['Parent occupation', 'Farmer (Father)', 'new'],
            ['Annual family income', '₹80,000', 'new'],
            ['District', '', ''],
          ].map(([l, v, s]) => (
            <div key={l} className="flex items-end justify-between gap-3 border-b border-line pb-2">
              <div>
                <p className="text-xs font-semibold text-ink-3">{l}</p>
                <p className={`font-medium ${v ? 'text-ink' : 'text-ink-3/50'}`}>{v || '—'}</p>
              </div>
              {s === 'ok' && <span className="chip bg-jade-50 text-jade">{Icon.check('size-3.5')}Confirmed</span>}
              {s === 'new' && <span className="chip bg-marigold-50 text-marigold">{Icon.dot('size-1.5')}Needs your OK</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="card absolute -bottom-8 -left-2 max-w-[17rem] rotate-[1deg] bg-jade p-4 text-white sm:-left-10">
        <p className="text-xs font-semibold tracking-wide text-white/70 uppercase">You said</p>
        <p className="mt-1 text-[15px] leading-snug" lang="kn">
          “ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand.”
        </p>
      </div>
      <div className="absolute -top-5 -right-1 rounded-2xl border border-line bg-card px-4 py-3 text-sm shadow-card sm:-right-6">
        <span className="font-semibold text-jade">Vaani:</span> Is ₹80,000 correct?
      </div>
    </div>
  )
}
