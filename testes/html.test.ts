import { describe, expect, it } from 'vitest'
import { cru, esc, html } from '../src/html.ts'

describe('html', () => {
  it('escapa o que entra por ${}', () => {
    expect(html`<p>${'<script>"x"&\'y\''}</p>`.valor).toBe('<p>&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;</p>')
  })

  it('não escapa html aninhado nem cru()', () => {
    const dentro = html`<b>${'a<b'}</b>`
    expect(html`<p>${dentro}${cru('<i>ok</i>')}</p>`.valor).toBe('<p><b>a&lt;b</b><i>ok</i></p>')
  })

  it('junta listas e some com falso/nulo', () => {
    expect(html`<ul>${['a', 'b'].map((x) => html`<li>${x}</li>`)}</ul>`.valor).toBe('<ul><li>a</li><li>b</li></ul>')
    expect(html`<p>${false}${null}${undefined}${0}</p>`.valor).toBe('<p>0</p>')
  })

  it('esc de valores não-texto', () => {
    expect(esc(3)).toBe('3')
    expect(esc(null)).toBe('')
  })
})
