import { appConfig } from '../services/firebaseConfig';
import type { SupportedLanguage } from './index';

export interface LegalPage {
  title: string;
  sections: { heading: string; body: string }[];
}

export const DELETION_REQUEST_EMAIL = appConfig.contactEmail;

export const privacy: Record<SupportedLanguage, LegalPage> = {
  'en-US': {
    title: 'Privacy policy',
    sections: [
      {
        heading: 'Information collection',
        body: 'We collect information that you provide when creating an account, including your name and email address. This information is used solely for authentication and user identification purposes.',
      },
      {
        heading: 'Data usage',
        body: 'Your personal information is used to provide access to the platform and to maintain the functionality of your account. We do not share your information with third parties.',
      },
      {
        heading: 'Data security',
        body: 'We implement appropriate security measures to protect your personal information from unauthorized access or disclosure.',
      },
      {
        heading: 'Contact',
        body: 'For any questions regarding this privacy policy, please contact the site administrator.',
      },
    ],
  },
  'pt-PT': {
    title: 'Política de privacidade',
    sections: [
      {
        heading: 'Recolha de informação',
        body: 'Recolhemos a informação que fornece ao criar uma conta, incluindo o seu nome e o seu endereço de correio eletrónico. Esta informação é usada apenas para autenticação e identificação do utilizador.',
      },
      {
        heading: 'Utilização dos dados',
        body: 'Os seus dados pessoais são usados para lhe dar acesso à plataforma e para manter a sua conta em funcionamento. Não partilhamos a sua informação com terceiros.',
      },
      {
        heading: 'Segurança dos dados',
        body: 'Aplicamos medidas de segurança adequadas para proteger os seus dados pessoais contra acesso ou divulgação não autorizados.',
      },
      {
        heading: 'Contacto',
        body: 'Para qualquer questão sobre esta política de privacidade, contacte o administrador do site.',
      },
    ],
  },
};

export const terms: Record<SupportedLanguage, LegalPage> = {
  'en-US': {
    title: 'Terms of service',
    sections: [
      {
        heading: 'Service description',
        body: 'This platform is a video index and library. It provides access to categorized dance video content. The service is provided as-is, without any warranties or guarantees.',
      },
      {
        heading: 'User data',
        body: 'We do not store any personal information beyond what is necessary for authentication. Video content and metadata are indexed for organizational purposes only.',
      },
      {
        heading: 'Account termination',
        body: 'We reserve the right to terminate or suspend any user account at any time, for any reason, without prior notice.',
      },
      {
        heading: 'No guarantees',
        body: 'This service is provided without any guarantees of availability, accuracy, or fitness for any particular purpose. We are not responsible for any loss or damage resulting from the use of this platform.',
      },
      {
        heading: 'Acceptable use',
        body: 'Users must use the platform responsibly and in accordance with applicable laws. Misuse of the platform may result in immediate account termination.',
      },
      {
        heading: 'Account and data deletion',
        body: 'To request deletion of your account and your data, contact the site administrator. All deletion requests are processed within 72 hours.',
      },
    ],
  },
  'pt-PT': {
    title: 'Termos de serviço',
    sections: [
      {
        heading: 'Descrição do serviço',
        body: 'Esta plataforma é um índice e uma biblioteca de vídeos. Dá acesso a vídeos de dança organizados por categorias. O serviço é prestado tal como está, sem garantias de qualquer tipo.',
      },
      {
        heading: 'Dados do utilizador',
        body: 'Não guardamos dados pessoais além do que é necessário para a autenticação. Os vídeos e os dados que os descrevem são indexados apenas para efeitos de organização.',
      },
      {
        heading: 'Cessação da conta',
        body: 'Reservamo-nos o direito de cessar ou suspender qualquer conta de utilizador a qualquer momento, por qualquer motivo e sem aviso prévio.',
      },
      {
        heading: 'Ausência de garantias',
        body: 'Este serviço é prestado sem garantias de disponibilidade, de exatidão ou de adequação a qualquer fim específico. Não somos responsáveis por perdas ou danos resultantes da utilização desta plataforma.',
      },
      {
        heading: 'Utilização aceitável',
        body: 'Os utilizadores devem usar a plataforma de forma responsável e em conformidade com a lei aplicável. O uso indevido da plataforma pode levar à cessação imediata da conta.',
      },
      {
        heading: 'Eliminação da conta e dos dados',
        body: 'Para pedir a eliminação da sua conta e dos seus dados, contacte o administrador do site. Todos os pedidos de eliminação são tratados no prazo de 72 horas.',
      },
    ],
  },
};
