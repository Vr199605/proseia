/** Tito, o tatu-bola, em estilo de xilogravura: silhueta de tinta com os traços "cavados" na cor do papel (--cut). */
export function Tito({ mood, className = '' }: { mood: 'open' | 'ball'; className?: string }) {
  if (mood === 'ball')
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="currentColor" />
        <g fill="none" stroke="var(--cut)" strokeWidth="4.5" strokeLinecap="round">
          <path d="M44 10 C27 40 27 80 44 110" /><path d="M58 7 C46 40 46 80 58 113" /><path d="M72 8 C65 40 65 80 72 112" />
        </g>
        <g fill="var(--cut)"><path d="M12 48l8-4v8zM12 64l8-4v8zM22 34l8-4v8zM22 78l8-4v8zM24 56l8-4v8z" /></g>
        <path d="M84 16 C108 34 112 78 92 101 C80 92 78 74 82 60 C85 46 79 32 84 16Z" fill="var(--cut)" />
        <path d="M87 24 C104 40 106 76 92 93 C85 84 84 72 87 60 C90 47 85 36 87 24Z" fill="currentColor" />
        <circle cx="95" cy="52" r="5" fill="var(--cut)" /><path d="M90 70q5 4 9 0" stroke="var(--cut)" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    )
  return (
    <svg viewBox="0 0 230 160" className={className} aria-hidden="true">
      <path d="M34 118 C18 120 8 128 4 140 C16 136 30 136 42 130Z" fill="currentColor" />
      <g fill="currentColor">
        <path d="M46 122h26l-3 24h-24zM80 126h20l-2 22H78zM128 126h20l3 22h-21zM152 120h22l5 26h-23z" />
        <path d="M152 74 C150 52 158 40 168 36 C172 46 172 54 170 62 C174 48 184 40 193 40 C194 52 188 62 183 68 C200 74 208 88 224 100 C229 104 227 112 220 113 C204 117 186 124 164 122 C152 118 150 96 152 74Z" />
        <path d="M22 122 C18 62 58 22 104 22 C146 22 172 58 168 124 C130 134 62 134 22 122Z" />
      </g>
      <g fill="none" stroke="var(--cut)" strokeWidth="5" strokeLinecap="round">
        <path d="M82 28 C70 58 68 96 74 126" /><path d="M99 25 C91 58 90 96 94 128" /><path d="M116 26 C113 58 112 96 114 128" /><path d="M170 78 C172 92 172 106 167 119" />
      </g>
      <g fill="var(--cut)">
        <path d="M34 100l9-5v10zM34 82l9-5v10zM50 108l9-5v10zM50 90l9-5v10zM50 72l9-5v10zM42 66l7-4v8zM62 54l7-4v8z" />
        <path d="M128 48l9-5v10zM128 66l9-5v10zM128 84l9-5v10zM128 102l9-5v10zM145 75l8-5v10zM145 93l8-5v10zM145 111l8-5v10z" />
        <circle cx="190" cy="86" r="6.5" />
        <path d="M52 140l2 6M60 140l1 6M86 142v6M137 142l1 6M162 140l2 6M170 139l2 6" stroke="var(--cut)" strokeWidth="2.5" />
      </g>
      <circle cx="191.5" cy="86" r="2.8" fill="currentColor" />
      <path d="M192 107 C201 108 208 106 213 103" fill="none" stroke="var(--cut)" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  )
}
