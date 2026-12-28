import type { Language } from "./language";
import type { PageText } from "./page";

const CREATOR = "https://luminoso.page";
const SOURCE = "https://github.com/luminoso/dance-library";

export const about: Record<Language, PageText> = {
  "en-GB": {
    title: "About the library",
    sections: [
      {
        heading: "What it is",
        body: "Dance Move Library is the dance school's video library. It brings together the recordings of events and classes, and lets you find a video by its dance or by a move. It is private: only people with an approved account can open it.",
      },
      {
        heading: "Getting in",
        body: "You sign in with your Google account. A teacher approves each new account. After that you see every event and, of the classes, the levels a teacher has given you.",
      },
      {
        heading: "Events and classes",
        body: "The library opens on the events, year by year, with the newest first. Choose an event to open its newest video. The event's other videos are below it. The classes have a tab of their own.",
      },
      {
        heading: "Finding a move",
        body: "Search by text, or filter by category, dance and move. On a video's page each move is listed with its time. Choose one and the video starts there. You can also loop it while you practise.",
      },
      {
        heading: "Where the videos come from",
        body: "The videos are on YouTube. Teachers add them to the library and tag the dance and the moves of each one.",
      },
      {
        heading: "Who made it",
        body: "The library was made by luminoso. The code is open source, under the AGPL-3.0 licence, and other schools can use it.",
        links: [
          { label: "luminoso.page", href: CREATOR },
          { label: "Source code on GitHub", href: SOURCE },
        ],
      },
      {
        heading: "Contact",
        body: "If you have a question about your account or a video, talk to a teacher at the school or contact the site administrator.",
      },
    ],
  },
  "pt-PT": {
    title: "Sobre a biblioteca",
    sections: [
      {
        heading: "O que é",
        body: "A Dance Move Library é a biblioteca de vídeos da escola de dança. Junta as gravações dos eventos e das aulas, e nela encontra um vídeo pela dança ou por um movimento. É privada: só quem tem a conta aprovada a pode abrir.",
      },
      {
        heading: "Como entrar",
        body: "Inicia sessão com a sua conta Google. Um professor aprova cada conta nova. Depois disso vê todos os eventos e, das aulas, os níveis que um professor lhe atribuiu.",
      },
      {
        heading: "Eventos e aulas",
        body: "A biblioteca abre nos eventos, ano a ano, com os mais recentes primeiro. Escolha um evento para abrir o vídeo mais recente. Os outros vídeos do evento estão por baixo. As aulas têm um separador próprio.",
      },
      {
        heading: "Encontrar um movimento",
        body: "Pesquise por texto ou filtre por categoria, dança e movimento. Na página de um vídeo, cada movimento aparece com o seu tempo. Escolha um e o vídeo começa nesse momento. Também o pode repetir enquanto pratica.",
      },
      {
        heading: "De onde vêm os vídeos",
        body: "Os vídeos estão no YouTube. Os professores adicionam-nos à biblioteca e marcam a dança e os movimentos de cada um.",
      },
      {
        heading: "Quem a criou",
        body: "A biblioteca foi criada por luminoso. O código é aberto, com a licença AGPL-3.0, e outras escolas podem usá-lo.",
        links: [
          { label: "luminoso.page", href: CREATOR },
          { label: "Código-fonte no GitHub", href: SOURCE },
        ],
      },
      {
        heading: "Contacto",
        body: "Se tiver dúvidas sobre a sua conta ou sobre um vídeo, fale com um professor da escola ou contacte o administrador do site.",
      },
    ],
  },
};
