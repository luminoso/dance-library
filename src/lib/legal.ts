import type { Language } from "./language";
import type { PageText } from "./page";

export const privacy: Record<Language, PageText> = {
  "en-GB": {
    title: "Privacy policy",
    sections: [
      {
        heading: "Signing in",
        body: "You sign in with your Google account. Google gives the library your name, your email address and an account number, which the library keeps so that a teacher can recognise and approve you. The library never sees your Google password.",
      },
      {
        heading: "What the library keeps",
        body: "Besides your name and email address, the library keeps whether your account is approved, whether you are an admin, and which class levels you may see. It also keeps your number of views, your number of visits and the date of your last visit. A log records new accounts, approved users signing out, and what admins change, with the name of the person. Admins can see all of this. An older account may still have a stored setting for access to events, which the library no longer uses.",
      },
      {
        heading: "Where the data is",
        body: "The data is stored with Google, in the Firebase project of whoever runs this library. It is used to give you access to the videos and to show admins how much the library is used. It is not sold or passed on to anyone else. As with other websites, the service that runs the server may keep a log of requests for some time: the address asked for, which can be that of a video, the time and an IP address, but not your name.",
      },
      {
        heading: "YouTube",
        body: "The videos and their pictures come from YouTube. Your browser loads them from YouTube when you open the library, so Google receives your IP address and may store cookies in your browser. Google's own privacy policy applies to that.",
      },
      {
        heading: "Usage statistics",
        body: "The library counts how many visits it gets and how often each video is viewed. About you it stores three things: your number of views, your number of visits and the date of your last visit. Admins can see them next to your name. The library does not store which videos you viewed. So as not to count the same view twice, the server holds a list of what you viewed that day in its memory. That list is never saved, and it starts again each day. Admins are not counted.",
      },
      {
        heading: "In your browser",
        body: "Your browser keeps your sign-in, the language you chose and which of your views were already counted that day, so a reload does not count them again. That list stays in the browser until a view on another day replaces it. The library itself has no advertising and uses no outside analytics service.",
      },
      {
        heading: "Contact",
        body: "To ask what the library keeps about you, or to have it deleted, contact the site administrator.",
      },
    ],
  },
  "pt-PT": {
    title: "Política de privacidade",
    sections: [
      {
        heading: "Início de sessão",
        body: "Inicia sessão com a sua conta Google. A Google dá à biblioteca o seu nome, o seu endereço de email e um número de conta, que a biblioteca guarda para que um professor o possa reconhecer e aprovar. A biblioteca nunca vê a palavra-passe da sua conta Google.",
      },
      {
        heading: "O que a biblioteca guarda",
        body: "Além do nome e do endereço de email, a biblioteca guarda se a sua conta está aprovada, se é admin e que níveis de aula pode ver. Guarda também o seu número de visualizações, o seu número de visitas e a data da sua última visita. Um registo guarda as contas novas, as saídas dos utilizadores aprovados e o que os admins alteram, com o nome da pessoa. Os admins podem ver tudo isto. Uma conta mais antiga pode ainda ter guardada uma opção de acesso a eventos, que a biblioteca já não usa.",
      },
      {
        heading: "Onde estão os dados",
        body: "Os dados estão guardados na Google, no projeto Firebase de quem gere esta biblioteca. Servem para lhe dar acesso aos vídeos e para mostrar aos admins quanto se usa a biblioteca. Não são vendidos nem passados a mais ninguém. Tal como noutros sites, o serviço onde o servidor corre pode manter durante algum tempo um registo de pedidos: o endereço pedido, que pode ser o de um vídeo, a hora e um endereço IP, mas não o seu nome.",
      },
      {
        heading: "YouTube",
        body: "Os vídeos e as suas imagens vêm do YouTube. O seu browser carrega-os do YouTube quando abre a biblioteca, por isso a Google recebe o seu endereço IP e pode guardar cookies no seu browser. A isso aplica-se a política de privacidade da própria Google.",
      },
      {
        heading: "Estatísticas de utilização",
        body: "A biblioteca conta quantas visitas recebe e quantas vezes cada vídeo é visto. Sobre si guarda três dados: o seu número de visualizações, o seu número de visitas e a data da sua última visita. Os admins podem vê-los junto ao seu nome. A biblioteca não guarda quais os vídeos que viu. Para não contar duas vezes a mesma visualização, o servidor tem em memória uma lista do que viu nesse dia. Essa lista nunca é gravada e recomeça todos os dias. Os admins não são contados.",
      },
      {
        heading: "No seu browser",
        body: "O seu browser guarda a sua sessão, a língua que escolheu e quais das suas visualizações já foram contadas nesse dia, para que recarregar a página não as conte de novo. Essa lista fica no browser até que uma visualização noutro dia a substitua. A biblioteca em si não tem publicidade nem usa serviços externos de estatísticas.",
      },
      {
        heading: "Contacto",
        body: "Para saber o que a biblioteca guarda sobre si, ou para pedir que seja apagado, contacte o administrador do site.",
      },
    ],
  },
};

export const terms: Record<Language, PageText> = {
  "en-GB": {
    title: "Terms of service",
    sections: [
      {
        heading: "Service description",
        body: "This platform is a video index and library. It provides access to categorized dance video content. The service is provided as-is, without any warranties or guarantees.",
      },
      {
        heading: "User data",
        body: "The library stores the personal data that the privacy policy lists, and no other. Video content and metadata are indexed for organizational purposes only.",
      },
      {
        heading: "Account termination",
        body: "We reserve the right to terminate or suspend any user account at any time, for any reason, without prior notice.",
      },
      {
        heading: "No guarantees",
        body: "This service is provided without any guarantees of availability, accuracy, or fitness for any particular purpose. We are not responsible for any loss or damage resulting from the use of this platform.",
      },
      {
        heading: "Acceptable use",
        body: "Users must use the platform responsibly and in accordance with applicable laws. Misuse of the platform may result in immediate account termination.",
      },
      {
        heading: "Account and data deletion",
        body: "To request deletion of your account and your data, contact the site administrator. All deletion requests are processed within 72 hours.",
      },
    ],
  },
  "pt-PT": {
    title: "Termos de serviço",
    sections: [
      {
        heading: "Descrição do serviço",
        body: "Esta plataforma é um índice e uma biblioteca de vídeos. Dá acesso a vídeos de dança organizados por categorias. O serviço é prestado tal como está, sem garantias de qualquer tipo.",
      },
      {
        heading: "Dados do utilizador",
        body: "A biblioteca guarda os dados pessoais indicados na política de privacidade, e nenhuns outros. Os vídeos e os dados que os descrevem são indexados apenas para efeitos de organização.",
      },
      {
        heading: "Cessação da conta",
        body: "Reservamo-nos o direito de cessar ou suspender qualquer conta de utilizador a qualquer momento, por qualquer motivo e sem aviso prévio.",
      },
      {
        heading: "Ausência de garantias",
        body: "Este serviço é prestado sem garantias de disponibilidade, de exatidão ou de adequação a qualquer fim específico. Não somos responsáveis por perdas ou danos resultantes da utilização desta plataforma.",
      },
      {
        heading: "Utilização aceitável",
        body: "Os utilizadores devem usar a plataforma de forma responsável e em conformidade com a lei aplicável. O uso indevido da plataforma pode levar à cessação imediata da conta.",
      },
      {
        heading: "Eliminação da conta e dos dados",
        body: "Para pedir a eliminação da sua conta e dos seus dados, contacte o administrador do site. Todos os pedidos de eliminação são tratados no prazo de 72 horas.",
      },
    ],
  },
};
