# Motor 3D de tinta (v2 dos jogos de movimento)

`shared/motion/ink3d.js` troca as formas do Kit `K` (`shared/motion/tv.js`) por sólidos WebGL: cor em dois tons, hachura e contorno de tinta preta. As regras (`sim.js`) não mudam.

- `K.three` é `true` com o 3D ligado. Sem ele vale o desenho 2D de sempre: TV antiga, PC sem placa de vídeo ou PC lento. **Todo jogo precisa funcionar dos dois jeitos.** Testar com `?v2=0` e `?v2=1`.
- O WebGL é colado na tela 2D cada vez que o jogo desenha direto no `ctx`. A ordem de pintura é a do código; a profundidade entre sólidos é de verdade (o z-buffer não é apagado na colagem).
  - Desenho no `ctx` no meio da cena cobre tudo o que já foi desenhado, e cada troca custa uma colagem. Ponha o `ctx` no começo (céu) ou no fim (placar, mira) e sólidos no meio. `K.flushes` conta as colagens: o alvo é menos de 12 por quadro.
- Não guarde cenário 3D num canvas separado: as formas não vão para ele. Com `K.three`, desenhe o cenário todo quadro.
- Jogo sem câmera (`K.cam` nulo): a câmera fica em (0, 0, -14) olhando o plano 16×9. Em z = 0, x = u e y = v do jogo; z maior vai para o fundo.
- Tela dividida: ponha `K.W`/`K.H` da fatia, chame `K.view3(x, y, w, h)` e depois `K.look`. No fim, `K.view3()`.

## Formas (além das do Kit: box, cyl, ball, poly, path, line, floor, person, item, sprite)

| Chamada | O que é |
|---|---|
| `K.rbox(x,y,z, w,h,d, yaw, cor, {roll, wedge})` | caixa pelo centro, girada; `wedge` afina em cima |
| `K.egg(x,y,z, rx,ry,rz, cor)` · `K.dome(x,y,z, r,h, cor)` | ovo · meia bola |
| `K.tube(a,b,r,cor)` · `K.rod(a,b,r,cor)` · `K.cone(base,ponta,r,cor)` | cano redondo · cilindro com tampa · cone |
| `K.torus(p, r, cor, normal, k)` | anel (aro, pneu) |
| `K.solid(malha, T, X, Y, Z, cor, o)` | malha com eixos livres: box, wedge, ball, dot, dome, cyl, tube, cone, torus |
| `K.pic(img, p, w, h, {roll, alpha})` · `K.label(texto, cor, linha)` | imagem virada para a câmera · texto como imagem |
| `K.crowd({...})` · `K.tree` · `K.pine` · `K.cloud` | torcida · árvores · nuvem |
| `K.item3(tipo, p, x, d, n, h, cor)` · `K.item3At(tipo, p, h, cor, graus)` | raquete, taco, arco… em 3D |
| `K.ribbon(pts, cor, w, back, alpha, px)` | fita virada para a câmera (rastro) |

Opções `o`: `top`, `side` (cores das faces), `ink: false` (sem contorno), `edge: false`, `flat` (sem luz), `alpha`, `flash`. `K.fog = cor` some com o longe. Mudou um canvas usado em `K.pic`? Some 1 em `img.inkVersion`.

Desenho pintado com linha preta grossa perto da câmera fica feio: prefira sólido. Cada sólido custa 2 desenhos na placa; fique abaixo de uns 900 por quadro (`K.draws`).

## Cenário grande e fixo

O KART não usa mais este motor: ele tem um próprio, em `shared/kart/world3d.js` com three.js. O resto desta seção vale para os outros jogos.

`K.batch()` junta formas que não mudam em poucos desenhos; `K.drawBatch(lote, { T, X, Y, Z, near, noHull })` desenha o lote inteiro. `near` (metros) pontilha o que está perto demais da câmera. Para parede que some assim, use também `noHull`: sem ele, o avesso do contorno aparece como uma parede preta.
