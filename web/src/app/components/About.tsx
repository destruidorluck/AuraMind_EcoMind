import { Heart, Eye, ShieldCheck, Zap } from "lucide-react";
import aparelhoMetalico from "../../imports/aparelho-metalico.png";
import { useDarkMode } from "../context/DarkModeContext";
import { useLanguage } from "../context/LanguageContext";
import { resolveAssetUrl } from "@/lib/assets";

const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

type ValueCard = {
  icon: typeof ShieldCheck;
  title: string;
  description: string;
  color: string;
};

export function About() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();

  const values: ValueCard[] = t(
    locale,
    [
      {
        icon: ShieldCheck,
        title: "Etica e Transparencia",
        description: "Dados tratados com seguranca, rastreabilidade e controle do usuario.",
        color: "from-blue-500 to-cyan-500",
      },
      {
        icon: Heart,
        title: "Inteligencia Empatica",
        description: "A IA acompanha seu contexto para apoiar foco e bem-estar digital.",
        color: "from-fuchsia-500 to-pink-500",
      },
      {
        icon: Eye,
        title: "Design Sensorial",
        description: "Interface visual clara, com feedbacks suaves e sem excesso de ruido.",
        color: "from-indigo-500 to-blue-500",
      },
      {
        icon: Zap,
        title: "Fluidez Tecnologica",
        description: "Integracoes que funcionam em segundo plano sem quebrar sua rotina.",
        color: "from-violet-500 to-purple-500",
      },
    ],
    [
      {
        icon: ShieldCheck,
        title: "Ethics & Transparency",
        description: "Data is handled with security, traceability and user control.",
        color: "from-blue-500 to-cyan-500",
      },
      {
        icon: Heart,
        title: "Empathetic Intelligence",
        description: "AI understands your context to protect focus and digital well-being.",
        color: "from-fuchsia-500 to-pink-500",
      },
      {
        icon: Eye,
        title: "Sensory Design",
        description: "Clear visual language with subtle feedback and low cognitive noise.",
        color: "from-indigo-500 to-blue-500",
      },
      {
        icon: Zap,
        title: "Technological Flow",
        description: "Integrations run in the background without breaking your routine.",
        color: "from-violet-500 to-purple-500",
      },
    ],
    [
      {
        icon: ShieldCheck,
        title: "Etica y Transparencia",
        description: "Los datos se tratan con seguridad, trazabilidad y control del usuario.",
        color: "from-blue-500 to-cyan-500",
      },
      {
        icon: Heart,
        title: "Inteligencia Empatica",
        description: "La IA entiende tu contexto para proteger foco y bienestar digital.",
        color: "from-fuchsia-500 to-pink-500",
      },
      {
        icon: Eye,
        title: "Diseno Sensorial",
        description: "Interfaz clara con feedback suave y menor ruido cognitivo.",
        color: "from-indigo-500 to-blue-500",
      },
      {
        icon: Zap,
        title: "Fluidez Tecnologica",
        description: "Integraciones en segundo plano sin romper tu rutina.",
        color: "from-violet-500 to-purple-500",
      },
    ],
  );

  const members = ["Leonardo de Carvalho", "Lucas Tome Goncalves", "Aura"];

  return (
    <div
      className={`py-20 transition-colors duration-300 ${isDarkMode
        ? "bg-gray-900"
        : "bg-[radial-gradient(circle_at_14%_18%,rgba(59,130,246,0.14),transparent_35%),radial-gradient(circle_at_88%_10%,rgba(99,102,241,0.1),transparent_32%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]"
        }`}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mb-16 text-center">
          <h1 className={`mb-4 text-4xl font-bold text-balance md:text-5xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {t(locale, "Sobre Nos", "About Us", "Sobre Nosotros")}
          </h1>
          <p className={`mx-auto max-w-3xl text-lg md:text-xl ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
            {t(
              locale,
              "Conheça a história e os propósitos por trás da Aura Mind e da nossa interface luminosa inteligente.",
              "Discover the history and purposes behind Aura Mind and our intelligent luminous interface.",
              "Conozca la historia y los propósitos detrás de Aura Mind y nuestra interfaz luminosa inteligente.",
            )}
          </p>
        </div>

        <div className="mb-14 grid gap-8 md:grid-cols-2">
          <article
            className={`rounded-3xl border p-8 shadow-lg ${isDarkMode ? "border-blue-800 bg-blue-950/45 text-blue-100" : "border-blue-100 bg-white/90 text-slate-700"
              }`}
          >
            <h2 className={`mb-4 text-2xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              {t(locale, "Nossa Missao", "Our Mission", "Nuestra Mision")}
            </h2>
            <p className="leading-relaxed">
              {t(
                locale,
                "Empoderar a criatividade e a produtividade humana por meio de uma IA integrada, unificando dispositivos e oferecendo assistência cognitiva natural via voz e luz.",
                "Empowering human creativity and productivity through integrated AI, unifying devices and offering natural cognitive assistance via voice and light.",
                "Empoderar la creatividad y la productividad humana a través de una IA integrada, unificando dispositivos y ofreciendo asistencia cognitiva natural mediante voz y luz.",
              )}
            </p>
          </article>

          <article
            className={`rounded-3xl border p-8 shadow-lg ${isDarkMode ? "border-violet-800 bg-violet-950/45 text-violet-100" : "border-blue-100 bg-white/90 text-slate-700"
              }`}
          >
            <h2 className={`mb-4 text-2xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              {t(locale, "Nossa Visao", "Our Vision", "Nuestra Vision")}
            </h2>
            <p className="leading-relaxed">
              {t(
                locale,
                "Consolidar-se como a principal interface de interação humano-computador, transformando a tecnologia em uma colaboradora ativa e inteligente em ambientes pessoais e profissionais.",
                "To become the premier human-computer interaction interface, transforming technology into an active, intelligent collaborator in personal and professional environments.",
                "Consolidarse como la principal interfaz de interacción humano-computadora, transformando la tecnología en una colaboradora activa e inteligente en entornos personales y profesionales.",
              )}
            </p>
          </article>
        </div>

        <section className="mb-20">
          <h2 className={`mb-10 text-center text-3xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {t(locale, "Nossos Valores", "Our Values", "Nuestros Valores")}
          </h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {values.map((value) => (
              <article
                key={value.title}
                className={`rounded-2xl border p-6 transition-transform duration-300 hover:-translate-y-1 ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white/90 shadow-sm"
                  }`}
              >
                <div className={`mb-4 inline-flex rounded-2xl bg-gradient-to-br p-3 text-white ${value.color}`}>
                  <value.icon className="h-6 w-6" />
                </div>
                <h3 className={`mb-2 text-lg font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{value.title}</h3>
                <p className={`text-sm leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>{value.description}</p>
              </article>
            ))}
          </div>
        </section>

<section className="mb-20 grid items-center gap-12 lg:grid-cols-2">
  <div>
    <h2 className={`mb-4 text-3xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
      {t(locale, "Nossa Gênese: O Ecossistema Aura Mind", "Our Genesis: The Aura Mind Ecosystem", "Nuestra Génesis: El Ecosistema Aura Mind")}
    </h2>
    <p className={`mb-6 leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
      {t(
        locale,
        "A Aura Mind emergiu no início de 2026, na Fatec Zona Sul, fundamentada em pesquisas de Experiência do Usuário (UX). O projeto nasceu da necessidade crítica de mitigar a fadiga digital e a fragmentação da atenção causada pelo excesso de notificações em interfaces convencionais.",
        "Aura Mind emerged in early 2026 at Fatec Zona Sul, grounded in User Experience (UX) research. The project was born from the critical need to mitigate digital fatigue and attention fragmentation caused by notification overload in conventional interfaces.",
        "Aura Mind surgió a principios de 2026 en Fatec Zona Sul, fundamentada en investigaciones de Experiencia de Usuario (UX). El proyecto nació de la necesidad crítica de mitigar la fatiga digital y la fragmentación de la atención causada por el exceso de notificaciones."
      )}
    </p>

    <div className={`space-y-6 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
      <div>
        <h4 className="font-semibold text-blue-500">
          {t(locale, "O Desafio Cognitivo", "The Cognitive Challenge", "El Desafío Cognitivo")}
        </h4>
        <p>
          {t(
            locale,
            "Identificamos que a dependência absoluta de telas para cada interação digital gera um ciclo de ansiedade e quebra constante do 'estado de flow'. A Aura Mind propõe uma mudança de paradigma: a transição da computação intrusiva para a computação pervasiva e silenciosa.",
            "We identified that absolute screen dependency for every digital interaction creates a cycle of anxiety and constant disruption of the 'flow state'. Aura Mind proposes a paradigm shift: the transition from intrusive computing to pervasive, silent computing.",
            "Identificamos que la dependencia absoluta de las pantallas genera un ciclo de ansiedad y ruptura del 'estado de flow'. Aura Mind propone un cambio de paradigma: la transición de la computación intrusiva a la computación silenciosa."
          )}
        </p>
      </div>

      <div>
        <h4 className="font-semibold text-blue-500">
          {t(locale, "A Visão Eco Mind", "The Eco Mind Vision", "La Visión Eco Mind")}
        </h4>
        <p className="mb-4">
          {t(
            locale,
            "O Eco Mind é a materialização física dessa filosofia. Um hardware inteligente que utiliza luz e voz como camadas de interface primárias, devolvendo ao usuário o controle sobre seu ambiente:",
            "Eco Mind is the physical embodiment of this philosophy. Intelligent hardware that uses light and voice as primary interface layers, giving the user control back over their environment:",
            "Eco Mind es la materialización física de esta filosofía. Un hardware inteligente que utiliza luz y voz como capas de interfaz primarias, devolviendo al usuario el control de su entorno:"
          )}
        </p>
        
        <ul className="list-none space-y-4">
          <li className="flex gap-3">
            <span className="text-blue-500">✦</span>
            <span>
              <strong>{t(locale, "Biofeedback Luminoso:", "Luminous Biofeedback:", "Biofeedback Lumínico:")}</strong>
              {" "}{t(locale, "Algoritmos que traduzem dados complexos em gradientes de luz orgânicos, reduzindo a carga cognitiva.", "Algorithms that translate complex data into organic light gradients, reducing cognitive load.", "Algoritmos que traducen datos complejos en gradientes de luz orgánicos.")}
            </span>
          </li>
          <li className="flex gap-3">
            <span className="text-blue-500">✦</span>
            <span>
              <strong>{t(locale, "Arquitetura de Foco:", "Focus Architecture:", "Arquitectura de Enfoque:")}</strong>
              {" "}{t(locale, "Iluminação dinâmica que se adapta ao ritmo circadiano e aos períodos de deep work do usuário.", "Dynamic lighting that adapts to circadian rhythms and the user's deep work periods.", "Iluminación dinámica que se adapta al ritmo circadiano y periodos de trabajo profundo.")}
            </span>
          </li>
        </ul>
      </div>

      <p className="border-l-2 border-blue-500 pl-4 font-medium italic">
        {t(
          locale,
          "Hoje, somos a fronteira entre a automação de alta performance e o design emocional, redefinindo como humanos e IAs coexistem.",
          "Today, we stand at the frontier of high-performance automation and emotional design, redefining how humans and AI coexist.",
          "Hoy, somos la frontera entre la automatización de alto rendimiento y el diseño emocional, redefiniendo la coexistencia entre humanos e IA."
        )}
      </p>
    </div>
  </div>

  {/* O bloco da imagem permanece o mesmo, garantindo a consistência visual */}
  <div
    className={`relative overflow-hidden rounded-[2.5rem] border p-8 ${isDarkMode
      ? "border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900"
      : "border-blue-100 bg-gradient-to-br from-white to-blue-50 shadow-[0_20px_60px_rgba(30,64,175,0.12)]"
      }`}
  >
    <div className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-12 -left-12 h-52 w-52 rounded-full bg-indigo-500/10 blur-3xl" />

    <h3 className="mb-6 text-center text-2xl font-semibold text-transparent bg-gradient-to-r from-blue-500 to-indigo-500 bg-clip-text">
      {t(locale, "Design e Inovação", "Design and Innovation", "Diseño e Innovación")}
    </h3>
    <img
      src={resolveAssetUrl(aparelhoMetalico)}
      alt="Aura Mind Eco Mind Device"
      className="mx-auto h-auto w-full max-w-[420px] object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.18)]"
    />
  </div>
</section>

        <section
          className={`rounded-3xl border p-10 text-center ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white/90 shadow-sm"
            }`}
        >
          <h2 className={`mb-3 text-3xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {t(locale, "Nossa Equipe", "Our Team", "Nuestro Equipo")}
          </h2>
          <p className={`mx-auto mb-8 max-w-3xl ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
            {t(
              locale,
              "Um time multidisciplinar de UX, produto e engenharia construindo uma assistente mais humana e objetiva.",
              "A multidisciplinary team from UX, product and engineering building a more human and practical assistant.",
              "Un equipo multidisciplinario de UX, producto e ingenieria construyendo una asistente mas humana y practica.",
            )}
          </p>
          <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
            {members.map((member) => (
              <article
                key={member}
                className={`rounded-2xl border p-6 ${isDarkMode ? "border-gray-600 bg-gray-900/40" : "border-blue-100 bg-white shadow-sm"
                  }`}
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-r from-blue-600 to-indigo-500 text-lg font-bold text-white">
                  {member.charAt(0)}
                </div>
                <p className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{member}</p>
                <p className={`mt-1 text-sm ${isDarkMode ? "text-blue-300" : "text-blue-700"}`}>UX/UI & Dev</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
