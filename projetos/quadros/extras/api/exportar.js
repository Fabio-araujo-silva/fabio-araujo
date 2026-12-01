// Só existe na versão publicada do simulador: a exportação dos TIFFs CMYK 300 dpi
// precisa dos arquivos originais em alta resolução, que ficam no PC do Fabio.
module.exports = (req, res) => {
  res.statusCode = 501
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(
    JSON.stringify({
      erro: 'A exportação em TIFF (CMYK 300 dpi) roda só no PC, onde estão os arquivos em alta. Aqui dá pra montar e ajustar a parede à vontade.',
    }),
  )
}
