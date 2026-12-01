/**
 * npm run validar — confere todos os projeto.json e a configuração do hub.
 * Sai com código 1 se tiver qualquer problema (o build também chama isso).
 */
import { lerRegistro, relatarProblemas } from './lib/registro.ts'

const { projetos, problemas } = lerRegistro()
const ruim = relatarProblemas(problemas)

if (ruim) {
  console.error('\nConserte os campos acima. Formato completo: esquema/projeto.schema.json e docs/novo-projeto.md')
  process.exit(1)
}

console.log(`✓ ${projetos.length} projeto(s) válido(s):`)
for (const p of projetos) console.log(`  ${p.slug.padEnd(16)} ${p.tipo.padEnd(11)} ${p.urlFinal}`)
