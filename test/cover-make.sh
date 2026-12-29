#!/bin/sh
# Corta uma foto da TV (16:9) e salva como capa do jogo em public/covers/<id>.jpg (720x405).
# Uso: sh test/cover-make.sh <id> <foto> <x> <y> <largura>     (a altura sai sozinha: 16:9)
# A foto vem de test/cover-shot.js. Corte longe do placar e das legendas: a capa mostra o jogo, o nome vai no HTML.
set -e
[ $# -eq 5 ] || { sed -n 2,4p "$0"; exit 1; }
cd "$(dirname "$0")/.."
mkdir -p public/covers
magick "$2" -crop "${5}x$(($5 * 9 / 16))+$3+$4" +repage -resize '720x405!' -strip -interlace Plane -quality 80 "public/covers/$1.jpg"
