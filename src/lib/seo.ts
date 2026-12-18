export function cabecalho(titulo: string, descricao: string) {
  const completo = `${titulo} · Operação Verão CBMPB`;
  return {
    meta: [
      { title: completo },
      { name: "description", content: descricao },
      { property: "og:title", content: completo },
      { property: "og:description", content: descricao },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
