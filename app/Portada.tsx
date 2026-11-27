import type { CSSProperties } from 'react'
import Link from 'next/link'
import { CabezaPase } from '@/components/CabezaPase'
import { Talon } from '@/components/Talon'
import { saldo } from '@/lib/plata'
import { FormularioLogin } from './login/FormularioLogin'

// Lo que muestra es el viaje del Excel que dio origen a Talón (Orlando + Miami, septiembre de 2027), sin nombres ni códigos.

type Celda = string | [texto: string, clase: string]

/** La planilla de antes, dibujada como planilla: lo único de la página que no es Talón. */
function Hoja({ celda, formula, anchos, filas, activa }: { celda: string; formula: string; anchos: number[]; filas: Celda[][]; activa: string }) {
  return (
    <div className="xls">
      <div className="xls-fx"><span>{celda}</span><i>fx</i><span>{formula}</span></div>
      <table>
        <colgroup><col style={{ width: 28 }} />{anchos.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
        <thead><tr><th />{anchos.map((_, i) => <th key={i}>{'ABCDEFGHIJK'[i]}</th>)}</tr></thead>
        <tbody>
          {filas.map((fila, r) => (
            <tr key={r}>
              <th>{r + 1}</th>
              {fila.map((c, i) => (typeof c === 'string' ? <td key={i}>{c}</td> : <td key={i} className={c[1]}>{c[0]}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="xls-hojas">{['PAGOS', 'CALENDARIO', '+'].map((h) => <span key={h} className={h === activa ? 'on' : undefined}>{h}</span>)}</div>
    </div>
  )
}

const vacia = (n: number): Celda[] => Array(n).fill('')

const PAGOS: Celda[][] = [
  ['COMPRA', 'TOTAL', 'PAGO 1', 'FECHA', 'PAGO 2', 'FECHA', 'PAGO 3', 'FECHA', 'PENDIENTE', 'QUE INCLUYE', 'NOTAS'].map((t): Celda => [t, 'hd']),
  ['DISNEY', ['2305,76', 'n'], ['400', 'n'], ['07/07/2026', 'n'], ['360,16', 'n'], ['########', 'n'], '', '', ['1545,6', 'n'],
    "3-Day Ticket with Admission to 1 Park Per Day; Disney's Art of Animation Resort - Little mermaid room; Memory Maker", ''],
  ['UNIVERSAL', ['1942,2', 'n'], ['268', 'n'], ['07/07/2026', 'n'], ['360', 'n'], ['31/07/2026', 'n'], ['360', 'n'], ['########', 'n'], ['954,2', 'n sel'],
    '2 días de ticket park to park (Universal Studios – Island of Adventure); Universal Endless Summer Resort - Surfside Inn and Suites; 2 Días Express Unlimited Pass', ''],
  ['RIU', ['920,23', 'n'], '', '', '', '', '', '', ['920,23', 'n'], '', ['SE ABONA 7 DIAS ANTES DE LA RESERVACION', 'rojo']],
  [['TOTAL', 'b'], ['5168,19', 'n b'], '', '', '', '', '', '', ['3420,03', 'n b'], '', ''],
  vacia(11),
]

const CALENDARIO: Celda[][] = [
  ['SABADO 4', 'DOMINGO 5', 'LUNES 6', 'MARTES 7', 'MIERCOLES 8', 'JUEVES 9', 'VIERNES 10'].map((t): Celda => [t, 'b']),
  [['MIAMI', 'rosa'], ['MIAMI', 'rosa sel'], ...Array<Celda>(5).fill(['ORLANDO', 'lila'])],
  ['LLEGADA A MIAMI 16:15', 'AVENTURA MALL', 'LLEGADA A ORLANDO', 'MAGIC KINGDOM', 'ANIMAL KINGDOM', 'HOLLYWOOD STUDIOS', 'CHECKOUT DISNEY'],
  ['CHECK IN AIRBNB AVENTURA', '', 'CHECK IN DISNEY', '', '', '', 'CHECK IN UNIVERSAL'],
  ['', '', '', '', '', '', 'SHOPPING'],
]

const INCLUYE = [
  ['Pagos con talón', 'Cuánto falta de cada compra, en cada moneda.'],
  ['Lo que vence', 'Lo de los próximos 30 días, arriba de todo.'],
  ['Opciones y reservas', 'Lo que estás mirando y lo que ya reservaste, juntos.'],
  ['Paquetes', 'Una compra, con el hotel y las entradas en su día.'],
  ['Días', 'El itinerario por ciudad. Un plan es una línea.'],
  ['Hoy', 'Lo que toca y el voucher para mostrar en la puerta.'],
  ['Sin conexión', 'Lo de hoy y los vouchers, también sin señal.'],
  ['Gastos del día', 'Se anotan con o sin señal.'],
  ['De a varios', 'Le mandás un link a quien viaja con vos.'],
  ['Celu y compu', 'Lo mismo en los dos. Se instala como una app.'],
]

const COMPRAS = [
  { t: 'Disney', d: 'Paquete · 6 al 10 de sep · Orlando', total: 230576, pagado: 76016 },
  { t: 'Universal', d: 'Paquete · 10 al 14 de sep · Orlando', total: 194220, pagado: 98800 },
  { t: 'Hotel RIU', d: 'Alojamiento · 14 al 18 de sep · Miami', total: 92023, pagado: 0 },
]

// septiembre de 2027: el 4 es sábado. Miami del 4 al 5 y del 14 al 18, Orlando del 6 al 13; 15, 16 y 17 sin planes
const ciudad = (d: number) => (d >= 15 && d <= 17 ? 'libre' : d <= 5 || d >= 14 ? 'mia' : 'orl')

const pase = (t: string, d: string, total: number, pagado: number) => (
  <div className="pass" key={t}>
    <div className="main"><span className="title">{t}</span><span className="sm mute">{d}</span></div>
    <Talon variante="falta" saldo={saldo(total, pagado)} moneda="USD" />
  </div>
)

export function Portada() {
  return (
    <div className="portada">
      <header className="bar">
        <Link className="brand" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/talon-mark.svg" alt="" />
          <span>Talón</span>
        </Link>
        <Link className="btn" href="/login">Entrá</Link>
      </header>
      <main>
        <section className="p-hero wrap">
          <div className="p-titular">
            <h1>Chau, planilla.</h1>
            <p className="p-lead">Talón junta las reservas, los pagos y los días del viaje, y contesta lo que la planilla no:</p>
          </div>
          <div className="gigante">
            <div className="g-dia">
              <span className="tag desc">Ejemplo: Orlando + Miami</span>
              <p className="g-q">¿Qué toca hoy?</p>
              <p className="g-cuando"><span className="city orl">Orlando</span><span>Domingo 12 de septiembre<span className="g-n"> · día 9 de 15</span></span></p>
              <p className="g-r">Universal Studios</p>
              <p className="g-noche">Esta noche: Universal Endless Summer Resort</p>
            </div>
            <div className="g-talon">
              <p className="g-q">¿Qué falta pagar?</p>
              <p className="g-amt">USD 3.420,03</p>
              <span className="g-holes" aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < 3 ? 'p' : undefined} style={{ '--d': `${350 + i * 140}ms` } as CSSProperties} />)}
              </span>
              <span className="lbl">de USD 5.168,19 cargados</span>
            </div>
          </div>
          <div className="p-mail">
            <FormularioLogin next="/" clase="mail-suelto" />
            <p className="sm mute">Entrás con tu mail y un código. Sin contraseña.</p>
          </div>
        </section>

        <section className="p-sec p-planilla wrap">
          <div className="p-txt">
            <h2>De fórmulas a frases.</h2>
            <p>Talón nació de un Excel: una hoja de pagos llena de fórmulas y un calendario pintado a mano. Funcionaba, pero solo lo entendía quien lo había armado.</p>
          </div>
          <div className="p-hojas" aria-hidden="true">
            <Hoja celda="I3" formula="=B3-C3-E3-G3" anchos={[84, 60, 46, 72, 50, 72, 44, 72, 72, 240, 250]} filas={PAGOS} activa="PAGOS" />
            <Hoja celda="B2" formula="MIAMI" anchos={[150, 100, 120, 100, 100, 120, 130]} filas={CALENDARIO} activa="CALENDARIO" />
          </div>
          <div className="p-muestra">
            <ul className="p-vs">
              <li>
                <span className="xls-celda">=B3-C3-E3-G3</span>
                {pase('Universal', 'Paquete · 10 al 14 de sep', 194220, 98800)}
              </li>
              <li>
                <span className="xls-celda rojo">SE ABONA 7 DIAS ANTES DE LA RESERVACION</span>
                <p className="p-frase">Vence el mar 7 de sep: <b>Hotel RIU</b>, {'USD 920,23'}.</p>
              </li>
              <li>
                <span className="xls-celda rosa">MIAMI</span>
                <div className="pass banded mia">
                  <div className="main">
                    <span className="title">Sábado 4 de septiembre</span>
                    <span className="mute">Miami · día 1 de 15</span>
                    <span className="p-plan"><b>16:15</b> Llegada a Miami</span>
                  </div>
                </div>
              </li>
            </ul>
            <p className="mute">Y la planilla no entra en el celular. Talón se usa igual en el celu y en la compu.</p>
          </div>
        </section>

        <section className="p-sec wrap">
          <div className="p-txt"><h2>Todo el viaje, en un lugar.</h2></div>
          <div className="pass p-incluye">
            <ul className="main">{INCLUYE.map(([t, d]) => <li key={t}><b>{t}</b><span className="sm mute">{d}</span></li>)}</ul>
          </div>
        </section>

        <section className="p-sec wrap">
          <div className="p-txt">
            <h2>Cada compra, con su talón.</h2>
            <p>Cargás cada pago y el talón se perfora. Siempre ves cuánto falta, en cada moneda y sin convertir.</p>
          </div>
          <div className="p-muestra">
            <p className="due"><span className="lbl">Vence en 7 días</span><span><b>Hotel RIU</b> · faltan {'USD 920,23'}</span></p>
            {COMPRAS.map((c) => pase(c.t, c.d, c.total, c.pagado))}
            <p className="sm mute">Lo que todavía estás mirando vive al lado de lo reservado. Cuando te decidís, tocás «Ya la reservé».</p>
          </div>
        </section>

        <section className="p-sec wrap">
          <div className="p-txt">
            <h2>El viaje, día por día.</h2>
            <p>Lo que reservaste aparece en su día. Los planes los sumás con una línea: «10:00 Magic Kingdom».</p>
          </div>
          <div className="p-muestra">
            <div className="p-mes" role="img" aria-label="Septiembre de 2027: el 4 y el 5 en Miami, del 6 al 13 en Orlando, del 14 al 18 en Miami; el 15, el 16 y el 17 sin planes">
              {['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((d) => <span key={d} className="dow">{d}</span>)}
              <span className="mes">Septiembre 2027</span>
              {Array.from({ length: 15 }, (_, i) => <span key={i} className={`d ${ciudad(i + 4)}`}>{i + 4}</span>)}
            </div>
            <p className="p-leyenda"><span className="city mia">Miami</span><span className="city orl">Orlando</span></p>
            <p className="free"><span className="sm"><b>15, 16 y 17 de sep</b> · Miami</span><span className="sm">3 días libres</span></p>
          </div>
        </section>

        <section className="p-ink">
          <div className="p-sec wrap">
            <div className="p-txt">
              <h2>Lo de hoy, a mano.</h2>
              <p>Hoy te muestra lo que toca, dónde dormís esa noche y el voucher para la puerta. Lo de hoy y los vouchers, también sin conexión.</p>
            </div>
            <div className="p-muestra">
              <p className="offline">
                <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M5.5 5.6A4 4 0 0 0 4 13h7.5M9 4.2A4 4 0 0 1 12.9 8 2.6 2.6 0 0 1 14 12.6" /></svg>
                <span><b>Sin conexión.</b> Ves lo que se guardó hoy a las 08:12.</span>
              </p>
              <div className="pass banded orl">
                <div className="main"><span className="title">Domingo 12 de septiembre</span><span className="mute">Orlando · día 9 de 15</span></div>
                <div className="dia-gasto"><span className="mute">Todavía no anotaron gastos hoy.</span><span className="btn solid">Anotá un gasto</span></div>
              </div>
              <div className="pass">
                <div className="main"><span className="title">Universal Studios <span className="sm mute">· parque</span></span></div>
                <div className="amano"><span className="btn">Abrí voucher.pdf</span></div>
              </div>
              <p className="sm">Los gastos del día se anotan igual, con o sin señal: se suben cuando abrís Talón con señal.</p>
            </div>
          </div>
        </section>

        <section className="p-sec p-cierre wrap">
          <div className="p-txt">
            <h2>Sumá a quien viaja con vos.</h2>
            <p>Desde el viaje le mandás un link a quien viaja con vos. Entra con su propio mail y ven lo mismo. Cualquiera carga una reserva o un pago.</p>
          </div>
          <FormularioLogin next="/">
            <CabezaPase como="h2" titulo={<><span>Tu próximo viaje,</span> <span>sin planilla.</span></>}
              bajada="Cargás las reservas y los pagos, y Talón te dice qué falta pagar y qué toca cada día." />
          </FormularioLogin>
        </section>
      </main>
      <footer className="p-pie">
        <b>Talón</b>
        <p className="sm mute">Talón anota lo que hacés afuera: no reserva, no paga ni cobra.</p>
      </footer>
    </div>
  )
}
