// Minimal markdown for lesson text.
//   **bold**  *pink emphasis*  `code`  ==highlight==
//   [[hej]] or [[hej|text to speak]]  → tappable Swedish that is read aloud
//   {de:Haus} {en:house}             → German / English comparison chips
//   - list items, 1. numbered items, blank line = new paragraph

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function inlineMd(s: string): string {
  return esc(s)
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, text: string, say?: string) => {
      return `<span class="say" data-say="${say ?? text}" role="button" tabindex="0">${text}</span>`;
    })
    .replace(/\{(de|en):([^}]+)\}/g, '<span class="$1">$2</span>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
    .replace(/==([^=]+)==/g, '<span class="hl">$1</span>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

export function mdToHtml(src: string): string {
  const blocks = src.trim().split(/\n\s*\n/);
  return blocks
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trimEnd());
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inlineMd(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
      }
      if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) {
        return `<ol>${lines.map((l) => `<li>${inlineMd(l.replace(/^\s*\d+\.\s+/, ''))}</li>`).join('')}</ol>`;
      }
      return `<p>${lines.map(inlineMd).join('<br>')}</p>`;
    })
    .join('');
}
