# Imagens da equipe

As imagens dos cartões da página **Sobre** (`sobre/`). A pasta começa vazia: quem
não tem imagem aparece com as iniciais.

- **Formato**: WebP (também aceita PNG, JPG e GIF). Transparência funciona.
- **Tamanho**: 640 px ou mais no maior lado; até uns 300 KB. Pixel art: o tamanho
  original, sem ampliar, com `pixel: true` no cadastro.
- **Proporção**: a moldura é quadrada e a imagem aparece **inteira**, sem corte. Uma
  imagem quadrada preenche a moldura; as outras deixam faixas do fundo do cartão.
- **Nome do arquivo**: minúsculas, números, hífen e ponto, sem espaço nem acento
  (`boloesquizo.webp`).

Depois de pôr o arquivo aqui, aponte para ele em `js/creditos.js`, na pessoa:

```js
imagem: { arquivo: "boloesquizo.webp", alt: "O que a imagem mostra" },
```

Só entre com imagem escolhida ou autorizada pela própria pessoa. O arquivo é público
para quem tiver o endereço, como todo arquivo de `assets/`.
