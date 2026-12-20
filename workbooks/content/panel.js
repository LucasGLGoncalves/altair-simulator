// Workbook 1 - the front panel
const KB = [0o41, 0, 0, 0o26, 0o200, 0o1, 0o16, 0, 0o32, 0o32, 0o32, 0o32, 0o11, 0o322, 0o10, 0, 0o333, 0o377, 0o252, 0o17, 0o127, 0o303, 0o10, 0];
const dep = (bytes, at = 0) => [['ADDR', at], ['EXAM'], ['DEP', bytes[0]], ...bytes.slice(1).map(b => ['DEPN', b])];
const ADD = [0o72, 0o200, 0, 0o107, 0o72, 0o201, 0, 0o200, 0o62, 0o202, 0, 0o166];
const SENSE = [0o333, 0o377, 0o62, 0o200, 0, 0o166];
const SUM = [0o76, 0, 0o6, 0o12, 0o200, 0o5, 0o302, 0o4, 0, 0o62, 0o200, 0, 0o166];

module.exports = {
  title: { pt: 'O painel de luzes', en: 'The front panel', de: 'Die Frontplatte', fr: 'La face avant' },
  sub: {
    pt: 'Chaves, luzes, octal e os primeiros programas digitados à mão',
    en: 'Switches, lights, octal and the first programs entered by hand',
    de: 'Schalter, Lämpchen, Oktal und die ersten von Hand eingegebenen Programme',
    fr: 'Interrupteurs, voyants, octal et premiers programmes entrés à la main'
  },
  intro: {
    pt: '<p>Este caderno é para ser feito com o simulador aberto ao lado. Cada capítulo começa com uma explicação curta e segue com exercícios. Tente resolver cada um no painel antes de abrir a resposta: a resposta mostra a sequência completa de chaves, com o valor em octal e o desenho das alavancas (▲ para cima = 1, ▼ para baixo = 0).</p><p>Se quiser mexer nas chaves depressa, desligue o <b>SAFE SWITCH</b> na barra superior: as chaves passam a mudar com um clique.</p>',
    en: '<p>Do this workbook with the simulator open beside it. Each chapter starts with a short explanation followed by exercises. Try each one on the panel before opening the answer: the answer shows the full sequence of switches, with the value in octal and a drawing of the levers (▲ up = 1, ▼ down = 0).</p><p>To flip switches quickly, turn the <b>SAFE SWITCH</b> off on the top bar: switches then change with one click.</p>',
    de: '<p>Bearbeite dieses Heft mit dem Simulator daneben. Jedes Kapitel beginnt mit einer kurzen Erklärung, danach folgen Übungen. Versuche jede Übung an der Frontplatte, bevor du die Lösung öffnest: Sie zeigt die ganze Schalterfolge mit dem Wert in Oktal und einer Zeichnung der Hebel (▲ oben = 1, ▼ unten = 0).</p><p>Um Schalter schnell umzulegen, schalte den <b>SAFE SWITCH</b> in der oberen Leiste aus: Dann wechseln die Schalter mit einem Klick.</p>',
    fr: '<p>Faites ce cahier avec le simulateur ouvert à côté. Chaque chapitre commence par une courte explication suivie d’exercices. Essayez chacun sur la face avant avant d’ouvrir la réponse : elle montre toute la suite d’interrupteurs, avec la valeur en octal et le dessin des leviers (▲ en haut = 1, ▼ en bas = 0).</p><p>Pour manipuler vite, mettez le <b>SAFE SWITCH</b> sur arrêt dans la barre du haut : les interrupteurs changent alors d’un clic.</p>'
  },
  chapters: [
    {
      id: 'numbers',
      title: { pt: 'Números nas chaves e nas luzes', en: 'Numbers on switches and lights', de: 'Zahlen auf Schaltern und Lämpchen', fr: 'Les nombres sur les interrupteurs et les voyants' },
      teach: {
        pt: '<p>O Altair não tem teclado nem tela: ele conversa em binário. Cada chave para cima vale 1, cada chave para baixo vale 0, e cada luz acesa vale 1. Ler dezesseis zeros e uns seguidos é cansativo, por isso o painel agrupa as chaves de três em três, com traços desenhados entre os grupos. Três bits formam um dígito <b>octal</b>, de 0 a 7: 000 é 0, 001 é 1, 010 é 2 e assim até 111, que é 7.</p><p>Um byte tem oito bits e é lido em três grupos: os dois bits de cima e duas trincas, como em <b>10 110 101 = 265</b>. Um endereço tem dezesseis bits e o costume da época era escrevê-lo como dois bytes em octal, o de cima e o de baixo: <b>000 200</b> quer dizer “byte alto 000, byte baixo 200”. Esse jeito se chama octal dividido (<i>split octal</i>). Quando precisar, converta para hexadecimal juntando os bits de quatro em quatro.</p>',
        en: '<p>The Altair has no keyboard and no screen: it talks in binary. A switch up is 1, a switch down is 0, and a lit lamp is 1. Reading sixteen ones and zeros in a row is tiring, so the panel groups the switches in threes, with lines printed between the groups. Three bits make one <b>octal</b> digit, 0 to 7: 000 is 0, 001 is 1, 010 is 2 and so on up to 111, which is 7.</p><p>A byte has eight bits and is read in three groups: the top two bits and two triplets, as in <b>10 110 101 = 265</b>. An address has sixteen bits, and the custom of the time was to write it as two bytes in octal, high and low: <b>000 200</b> means “high byte 000, low byte 200”. This is called split octal. When you need hexadecimal, regroup the bits by four.</p>',
        de: '<p>Der Altair hat weder Tastatur noch Bildschirm: Er spricht binär. Ein Schalter oben ist 1, unten ist 0, und ein leuchtendes Lämpchen ist 1. Sechzehn Einsen und Nullen hintereinander zu lesen ist mühsam, deshalb gruppiert die Frontplatte die Schalter zu dritt, mit aufgedruckten Strichen zwischen den Gruppen. Drei Bits ergeben eine <b>Oktal</b>ziffer von 0 bis 7: 000 ist 0, 001 ist 1, 010 ist 2 und so weiter bis 111, also 7.</p><p>Ein Byte hat acht Bits und wird in drei Gruppen gelesen: die obersten zwei Bits und zwei Dreiergruppen, etwa <b>10 110 101 = 265</b>. Eine Adresse hat sechzehn Bits; damals schrieb man sie als zwei Bytes in Oktal, oberes und unteres: <b>000 200</b> heißt „oberes Byte 000, unteres Byte 200“. Das nennt man geteiltes Oktal (<i>split octal</i>). Für Hexadezimal gruppiert man die Bits zu vieren.</p>',
        fr: '<p>L’Altair n’a ni clavier ni écran : il parle en binaire. Un interrupteur en haut vaut 1, en bas 0, et un voyant allumé vaut 1. Lire seize zéros et uns à la suite est fatigant ; la face avant regroupe donc les interrupteurs par trois, avec des traits imprimés entre les groupes. Trois bits forment un chiffre <b>octal</b>, de 0 à 7 : 000 vaut 0, 001 vaut 1, 010 vaut 2 et ainsi de suite jusqu’à 111, qui vaut 7.</p><p>Un octet a huit bits et se lit en trois groupes : les deux bits du haut puis deux triplets, comme dans <b>10 110 101 = 265</b>. Une adresse a seize bits ; l’usage de l’époque était de l’écrire en deux octets en octal, haut puis bas : <b>000 200</b> veut dire « octet haut 000, octet bas 200 ». C’est l’octal partagé (<i>split octal</i>). Pour l’hexadécimal, regroupez les bits par quatre.</p>'
      },
      exercises: [
        {
          id: 'p-read-byte',
          t: { pt: 'Lendo um byte nas chaves', en: 'Reading a byte on the switches', de: 'Ein Byte von den Schaltern ablesen', fr: 'Lire un octet sur les interrupteurs' },
          q: { pt: '<p>As chaves A7 a A0 estão assim: {{SWS:265}}. Qual é o valor em octal, em hexadecimal e em decimal?</p>', en: '<p>Switches A7 to A0 are set like this: {{SWS:265}}. What is the value in octal, in hexadecimal and in decimal?</p>', de: '<p>Die Schalter A7 bis A0 stehen so: {{SWS:265}}. Wie lautet der Wert in Oktal, Hexadezimal und Dezimal?</p>', fr: '<p>Les interrupteurs A7 à A0 sont ainsi : {{SWS:265}}. Quelle est la valeur en octal, en hexadécimal et en décimal ?</p>' },
          a: {
            pt: '<p>Os bits são 10 110 101. Em trincas, da direita: 101 = 5, 110 = 6, 10 = 2, logo <b>265 octal</b>. De quatro em quatro: 1011 = B, 0101 = 5, logo <b>B5 hex</b>. Em decimal: 2×64 + 6×8 + 5 = <b>181</b>.</p>',
            en: '<p>The bits are 10 110 101. In triplets from the right: 101 = 5, 110 = 6, 10 = 2, so <b>265 octal</b>. In fours: 1011 = B, 0101 = 5, so <b>B5 hex</b>. In decimal: 2×64 + 6×8 + 5 = <b>181</b>.</p>',
            de: '<p>Die Bits sind 10 110 101. In Dreiergruppen von rechts: 101 = 5, 110 = 6, 10 = 2, also <b>265 oktal</b>. In Vierergruppen: 1011 = B, 0101 = 5, also <b>B5 hex</b>. Dezimal: 2×64 + 6×8 + 5 = <b>181</b>.</p>',
            fr: '<p>Les bits sont 10 110 101. Par triplets depuis la droite : 101 = 5, 110 = 6, 10 = 2, donc <b>265 en octal</b>. Par quatre : 1011 = B, 0101 = 5, donc <b>B5 en hexa</b>. En décimal : 2×64 + 6×8 + 5 = <b>181</b>.</p>'
          },
          check: { fn: () => (parseInt('265', 8) === 0b10110101 && 0xB5 === 181) || 'conversion' }
        },
        {
          id: 'p-set-addr',
          t: { pt: 'Montando um endereço', en: 'Setting an address', de: 'Eine Adresse einstellen', fr: 'Composer une adresse' },
          q: { pt: '<p>Quais chaves de endereço ficam para cima para o endereço <b>001 017</b> (octal dividido)? Quanto é isso em hexadecimal?</p>', en: '<p>Which address switches go up for address <b>001 017</b> (split octal)? What is it in hexadecimal?</p>', de: '<p>Welche Adressschalter stehen oben für die Adresse <b>001 017</b> (geteiltes Oktal)? Wie lautet sie hexadezimal?</p>', fr: '<p>Quels interrupteurs d’adresse sont en haut pour l’adresse <b>001 017</b> (octal partagé) ? Combien cela fait-il en hexadécimal ?</p>' },
          a: {
            pt: '<p>Byte alto 001 = 00 000 001: só <b>A8</b>. Byte baixo 017 = 00 001 111: <b>A3, A2, A1 e A0</b>. Todas as outras ficam para baixo: {{SWS:001 017}}. Em hexadecimal: 0000 0001 0000 1111 = <b>010F</b>.</p>',
            en: '<p>High byte 001 = 00 000 001: only <b>A8</b>. Low byte 017 = 00 001 111: <b>A3, A2, A1 and A0</b>. All the others stay down: {{SWS:001 017}}. In hexadecimal: 0000 0001 0000 1111 = <b>010F</b>.</p>',
            de: '<p>Oberes Byte 001 = 00 000 001: nur <b>A8</b>. Unteres Byte 017 = 00 001 111: <b>A3, A2, A1 und A0</b>. Alle anderen bleiben unten: {{SWS:001 017}}. Hexadezimal: 0000 0001 0000 1111 = <b>010F</b>.</p>',
            fr: '<p>Octet haut 001 = 00 000 001 : seulement <b>A8</b>. Octet bas 017 = 00 001 111 : <b>A3, A2, A1 et A0</b>. Tous les autres restent en bas : {{SWS:001 017}}. En hexadécimal : 0000 0001 0000 1111 = <b>010F</b>.</p>'
          },
          check: { fn: () => ((parseInt('001', 8) << 8 | parseInt('017', 8)) === 0x010F) || 'conversion' }
        },
        {
          id: 'p-read-leds',
          t: { pt: 'Lendo as luzes de endereço', en: 'Reading the address lights', de: 'Die Adresslämpchen ablesen', fr: 'Lire les voyants d’adresse' },
          q: { pt: '<p>Depois de um EXAMINE, as luzes A15 a A0 mostram {{LEDS:000 371}}. Qual endereço está sendo examinado, em octal dividido, hexadecimal e decimal?</p>', en: '<p>After an EXAMINE, lights A15 to A0 show {{LEDS:000 371}}. Which address is being examined, in split octal, hexadecimal and decimal?</p>', de: '<p>Nach einem EXAMINE zeigen die Lämpchen A15 bis A0 {{LEDS:000 371}}. Welche Adresse wird angezeigt, in geteiltem Oktal, hexadezimal und dezimal?</p>', fr: '<p>Après un EXAMINE, les voyants A15 à A0 montrent {{LEDS:000 371}}. Quelle adresse est examinée, en octal partagé, en hexadécimal et en décimal ?</p>' },
          a: {
            pt: '<p>O byte alto está todo apagado: 000. O byte baixo é 11 111 001 = <b>371</b>. Endereço <b>000 371</b> = 00F9 hex = <b>249</b>.</p>',
            en: '<p>The high byte is all dark: 000. The low byte is 11 111 001 = <b>371</b>. Address <b>000 371</b> = 00F9 hex = <b>249</b>.</p>',
            de: '<p>Das obere Byte ist ganz dunkel: 000. Das untere Byte ist 11 111 001 = <b>371</b>. Adresse <b>000 371</b> = 00F9 hex = <b>249</b>.</p>',
            fr: '<p>L’octet haut est tout éteint : 000. L’octet bas est 11 111 001 = <b>371</b>. Adresse <b>000 371</b> = 00F9 en hexa = <b>249</b>.</p>'
          },
          check: { fn: () => (parseInt('371', 8) === 249 && 249 === 0xF9) || 'conversion' }
        },
        {
          id: 'p-hex-oct',
          t: { pt: 'Do hexadecimal para as chaves', en: 'From hexadecimal to the switches', de: 'Von Hexadezimal zu den Schaltern', fr: 'De l’hexadécimal aux interrupteurs' },
          q: { pt: '<p>Uma tabela moderna diz que a instrução LDA tem o código <b>3A</b> hex. Como fica nas chaves A7–A0 e em octal?</p>', en: '<p>A modern table says the LDA instruction has the code <b>3A</b> hex. How does it look on switches A7–A0, and in octal?</p>', de: '<p>Eine moderne Tabelle sagt, der Befehl LDA habe den Code <b>3A</b> hex. Wie sieht das auf den Schaltern A7–A0 und in Oktal aus?</p>', fr: '<p>Une table moderne indique que l’instruction LDA a le code <b>3A</b> en hexa. Comment cela se présente-t-il sur les interrupteurs A7–A0 et en octal ?</p>' },
          a: {
            pt: '<p>3A = 0011 1010. Reagrupando em trincas: 00 111 010 = <b>072</b>. Chaves: {{SWS:072}}. Por isso os programadores do Altair sabiam de cor que “072 é LDA”.</p>',
            en: '<p>3A = 0011 1010. Regrouped in threes: 00 111 010 = <b>072</b>. Switches: {{SWS:072}}. That is why Altair programmers knew by heart that “072 is LDA”.</p>',
            de: '<p>3A = 0011 1010. In Dreiergruppen: 00 111 010 = <b>072</b>. Schalter: {{SWS:072}}. Darum wussten Altair-Programmierer auswendig: „072 ist LDA“.</p>',
            fr: '<p>3A = 0011 1010. Regroupé par trois : 00 111 010 = <b>072</b>. Interrupteurs : {{SWS:072}}. C’est pourquoi les programmeurs de l’Altair savaient par cœur que « 072, c’est LDA ».</p>'
          },
          check: { fn: () => (0x3A === parseInt('072', 8)) || 'conversion' }
        }
      ]
    },
    {
      id: 'examine',
      title: { pt: 'EXAMINE e DEPOSIT', en: 'EXAMINE and DEPOSIT', de: 'EXAMINE und DEPOSIT', fr: 'EXAMINE et DEPOSIT' },
      teach: {
        pt: '<p>Para ver o conteúdo de uma posição de memória, ponha o endereço nas chaves A15–A0 e acione <b>EXAMINE</b>: as luzes de endereço mostram o endereço e as luzes D7–D0 mostram o byte guardado ali. <b>EXAMINE NEXT</b> avança uma posição a cada toque, sem precisar mexer nas chaves de endereço.</p><p>Para gravar, ponha o byte nas chaves A7–A0 (as de dados são as mesmas oito chaves de baixo) e acione <b>DEPOSIT</b>: o byte vai para o endereço que está nas luzes. <b>DEPOSIT NEXT</b> primeiro avança uma posição e depois grava. O ritmo de quem digitava programas era sempre o mesmo: EXAMINE no endereço inicial, DEPOSIT no primeiro byte e DEPOSIT NEXT em todos os outros.</p>',
        en: '<p>To see what a memory location holds, set the address on switches A15–A0 and press <b>EXAMINE</b>: the address lights show the address and lights D7–D0 show the byte stored there. <b>EXAMINE NEXT</b> moves on one location each time, without touching the address switches.</p><p>To store a byte, set it on switches A7–A0 (the data switches are the same eight lower switches) and press <b>DEPOSIT</b>: the byte goes to the address shown on the lights. <b>DEPOSIT NEXT</b> first moves on one location and then stores. The rhythm of anyone entering a program was always the same: EXAMINE the start address, DEPOSIT the first byte and DEPOSIT NEXT all the others.</p>',
        de: '<p>Um den Inhalt einer Speicherstelle zu sehen, stellt man die Adresse an A15–A0 ein und betätigt <b>EXAMINE</b>: Die Adresslämpchen zeigen die Adresse, D7–D0 das dort gespeicherte Byte. <b>EXAMINE NEXT</b> rückt bei jedem Druck eine Stelle weiter, ohne die Adressschalter anzufassen.</p><p>Zum Speichern stellt man das Byte an A7–A0 ein (die Datenschalter sind dieselben unteren acht Schalter) und betätigt <b>DEPOSIT</b>: Das Byte landet an der angezeigten Adresse. <b>DEPOSIT NEXT</b> rückt erst eine Stelle weiter und speichert dann. Der Rhythmus beim Eintasten war immer gleich: EXAMINE auf die Startadresse, DEPOSIT für das erste Byte und DEPOSIT NEXT für alle weiteren.</p>',
        fr: '<p>Pour voir le contenu d’une case mémoire, placez l’adresse sur A15–A0 et actionnez <b>EXAMINE</b> : les voyants d’adresse montrent l’adresse et D7–D0 l’octet qui s’y trouve. <b>EXAMINE NEXT</b> avance d’une case à chaque fois, sans toucher aux interrupteurs d’adresse.</p><p>Pour écrire, placez l’octet sur A7–A0 (les interrupteurs de données sont les huit du bas) et actionnez <b>DEPOSIT</b> : l’octet va à l’adresse affichée. <b>DEPOSIT NEXT</b> avance d’abord d’une case puis écrit. Le rythme de qui entrait un programme était toujours le même : EXAMINE sur l’adresse de départ, DEPOSIT pour le premier octet et DEPOSIT NEXT pour tous les autres.</p>'
      },
      exercises: [
        {
          id: 'p-examine',
          t: { pt: 'Examinar um endereço', en: 'Examine an address', de: 'Eine Adresse untersuchen', fr: 'Examiner une adresse' },
          q: { pt: '<p>Com o Altair ligado, examine o endereço <b>000 100</b>. Quais luzes de endereço acendem?</p>', en: '<p>With the Altair on, examine address <b>000 100</b>. Which address lights come on?</p>', de: '<p>Untersuche bei eingeschaltetem Altair die Adresse <b>000 100</b>. Welche Adresslämpchen leuchten?</p>', fr: '<p>L’Altair allumé, examinez l’adresse <b>000 100</b>. Quels voyants d’adresse s’allument ?</p>' },
          a: { pt: '<p>Só <b>A6</b> acende: 100 octal = 01 000 000. As luzes de dados mostram o que estiver guardado lá.</p>', en: '<p>Only <b>A6</b> lights: 100 octal = 01 000 000. The data lights show whatever is stored there.</p>', de: '<p>Nur <b>A6</b> leuchtet: 100 oktal = 01 000 000. Die Datenlämpchen zeigen, was dort gespeichert ist.</p>', fr: '<p>Seul <b>A6</b> s’allume : 100 en octal = 01 000 000. Les voyants de données montrent ce qui y est rangé.</p>' },
          steps: [['ADDR', 0o100], ['EXAM'], ['LOOK', undefined, { pt: 'A6 aceso', en: 'A6 lit', de: 'A6 leuchtet', fr: 'A6 allumé' }]],
          check: { expect: { busA: 0o100 } }
        },
        {
          id: 'p-deposit',
          t: { pt: 'Depositar um programa de três bytes', en: 'Deposit a three-byte program', de: 'Ein Drei-Byte-Programm eingeben', fr: 'Déposer un programme de trois octets' },
          q: { pt: '<p>Grave a partir do endereço 000 000 os bytes <b>076 052 166</b> (MVI A,052 e HLT).</p>', en: '<p>Store the bytes <b>076 052 166</b> (MVI A,052 and HLT) starting at address 000 000.</p>', de: '<p>Speichere ab Adresse 000 000 die Bytes <b>076 052 166</b> (MVI A,052 und HLT).</p>', fr: '<p>Rangez à partir de l’adresse 000 000 les octets <b>076 052 166</b> (MVI A,052 et HLT).</p>' },
          a: { pt: '<p>EXAMINE no início, DEPOSIT no primeiro byte, DEPOSIT NEXT nos demais:</p>', en: '<p>EXAMINE the start, DEPOSIT the first byte, DEPOSIT NEXT the rest:</p>', de: '<p>EXAMINE auf den Anfang, DEPOSIT für das erste Byte, DEPOSIT NEXT für den Rest:</p>', fr: '<p>EXAMINE au début, DEPOSIT pour le premier octet, DEPOSIT NEXT pour les autres :</p>' },
          steps: dep([0o76, 0o52, 0o166]),
          check: { expect: { mem: { '0': [0o76, 0o52, 0o166] } } }
        },
        {
          id: 'p-verify',
          t: { pt: 'Conferir o que foi digitado', en: 'Check what you entered', de: 'Das Eingegebene prüfen', fr: 'Vérifier ce qui a été entré' },
          q: { pt: '<p>Confira o programa do exercício anterior sem mudar nada na memória. O que as luzes de dados mostram em cada passo?</p>', en: '<p>Check the program from the previous exercise without changing memory. What do the data lights show at each step?</p>', de: '<p>Prüfe das Programm der vorigen Übung, ohne den Speicher zu ändern. Was zeigen die Datenlämpchen bei jedem Schritt?</p>', fr: '<p>Vérifiez le programme de l’exercice précédent sans modifier la mémoire. Que montrent les voyants de données à chaque étape ?</p>' },
          a: { pt: '<p>Use só EXAMINE e EXAMINE NEXT: eles leem e nunca escrevem.</p>', en: '<p>Use only EXAMINE and EXAMINE NEXT: they read and never write.</p>', de: '<p>Nur EXAMINE und EXAMINE NEXT verwenden: Sie lesen und schreiben nie.</p>', fr: '<p>N’utilisez que EXAMINE et EXAMINE NEXT : ils lisent et n’écrivent jamais.</p>' },
          steps: [['ADDR', 0], ['EXAM', undefined, { pt: 'D7–D0 = 076', en: 'D7–D0 = 076', de: 'D7–D0 = 076', fr: 'D7–D0 = 076' }], ['EXN', undefined, { pt: 'D7–D0 = 052', en: 'D7–D0 = 052', de: 'D7–D0 = 052', fr: 'D7–D0 = 052' }], ['EXN', undefined, { pt: 'D7–D0 = 166', en: 'D7–D0 = 166', de: 'D7–D0 = 166', fr: 'D7–D0 = 166' }]],
          check: { init: { '0': [0o76, 0o52, 0o166] }, expect: { busA: 2, busD: 0o166 } }
        },
        {
          id: 'p-fix',
          t: { pt: 'Corrigindo um byte errado', en: 'Fixing a wrong byte', de: 'Ein falsches Byte korrigieren', fr: 'Corriger un octet faux' },
          q: { pt: '<p>Você digitou 062 no endereço 000 001 em vez de 052. Corrija só esse byte.</p>', en: '<p>You entered 062 at address 000 001 instead of 052. Fix only that byte.</p>', de: '<p>Du hast an Adresse 000 001 versehentlich 062 statt 052 eingegeben. Korrigiere nur dieses Byte.</p>', fr: '<p>Vous avez entré 062 à l’adresse 000 001 au lieu de 052. Corrigez seulement cet octet.</p>' },
          a: { pt: '<p>Examine o endereço do erro e faça um DEPOSIT (não DEPOSIT NEXT, que gravaria no endereço seguinte).</p>', en: '<p>Examine the wrong address and press DEPOSIT (not DEPOSIT NEXT, which would store at the next address).</p>', de: '<p>Die falsche Adresse untersuchen und DEPOSIT betätigen (nicht DEPOSIT NEXT, das an der nächsten Adresse speichern würde).</p>', fr: '<p>Examinez l’adresse fautive et actionnez DEPOSIT (pas DEPOSIT NEXT, qui écrirait à l’adresse suivante).</p>' },
          steps: [['ADDR', 1], ['EXAM'], ['DEP', 0o52]],
          check: { init: { '0': [0o76, 0o62, 0o166] }, expect: { mem: { '0': [0o76, 0o52, 0o166] } } }
        }
      ]
    },
    {
      id: 'run',
      title: { pt: 'Executando programas', en: 'Running programs', de: 'Programme ausführen', fr: 'Exécuter des programmes' },
      teach: {
        pt: '<p>Com o programa na memória, acione <b>RESET</b> para que o processador comece no endereço 000 000 e depois <b>RUN</b>. O programa corre até encontrar HLT (a luz HLTA acende) ou até você acionar <b>STOP</b>. Com o Altair parado, EXAMINE volta a funcionar e você pode olhar os resultados na memória.</p><p>As oito chaves de cima, A15 a A8, também são as <b>sense switches</b>: um programa as lê com a instrução IN 377. É a única entrada de dados do Altair sem terminal. E <b>SINGLE STEP</b> avança o processador um ciclo de máquina por vez, para você ver cada leitura e escrita acontecendo nas luzes.</p>',
        en: '<p>With the program in memory, press <b>RESET</b> so the processor starts at address 000 000, then <b>RUN</b>. The program runs until it meets HLT (the HLTA light comes on) or until you press <b>STOP</b>. With the Altair stopped, EXAMINE works again and you can look at the results in memory.</p><p>The eight upper switches, A15 to A8, are also the <b>sense switches</b>: a program reads them with the instruction IN 377. It is the Altair’s only input without a terminal. And <b>SINGLE STEP</b> moves the processor one machine cycle at a time, so you can watch every read and write on the lights.</p>',
        de: '<p>Steht das Programm im Speicher, betätigt man <b>RESET</b>, damit der Prozessor bei Adresse 000 000 beginnt, und dann <b>RUN</b>. Das Programm läuft bis zu einem HLT (das Lämpchen HLTA geht an) oder bis man <b>STOP</b> betätigt. Ist der Altair angehalten, funktioniert EXAMINE wieder, und man kann die Ergebnisse im Speicher ansehen.</p><p>Die oberen acht Schalter A15 bis A8 sind zugleich die <b>Sense-Schalter</b>: Ein Programm liest sie mit dem Befehl IN 377. Das ist die einzige Eingabe des Altair ohne Terminal. Und <b>SINGLE STEP</b> lässt den Prozessor jeweils einen Maschinenzyklus weiterlaufen, sodass man jeden Lese- und Schreibzugriff an den Lämpchen verfolgen kann.</p>',
        fr: '<p>Le programme en mémoire, actionnez <b>RESET</b> pour que le processeur parte de l’adresse 000 000, puis <b>RUN</b>. Le programme tourne jusqu’à un HLT (le voyant HLTA s’allume) ou jusqu’à ce que vous actionniez <b>STOP</b>. L’Altair arrêté, EXAMINE fonctionne de nouveau et vous pouvez lire les résultats en mémoire.</p><p>Les huit interrupteurs du haut, A15 à A8, sont aussi les <b>sense switches</b> : un programme les lit avec l’instruction IN 377. C’est la seule entrée de l’Altair sans terminal. Et <b>SINGLE STEP</b> fait avancer le processeur d’un cycle machine à la fois, pour voir chaque lecture et écriture sur les voyants.</p>'
      },
      exercises: [
        {
          id: 'p-add',
          t: { pt: 'Somar dois números', en: 'Add two numbers', de: 'Zwei Zahlen addieren', fr: 'Additionner deux nombres' },
          q: { pt: '<p>Digite o programa abaixo no endereço 000 000. Ele soma o byte de 000 200 com o de 000 201 e guarda o resultado em 000 202. Ponha 005 e 003 como dados, execute e leia o resultado.</p><pre class="code">072 200 000   LDA 200\n107           MOV B,A\n072 201 000   LDA 201\n200           ADD B\n062 202 000   STA 202\n166           HLT</pre>', en: '<p>Enter the program below at address 000 000. It adds the byte at 000 200 to the one at 000 201 and stores the result at 000 202. Use 005 and 003 as data, run it and read the result.</p><pre class="code">072 200 000   LDA 200\n107           MOV B,A\n072 201 000   LDA 201\n200           ADD B\n062 202 000   STA 202\n166           HLT</pre>', de: '<p>Gib das Programm unten ab Adresse 000 000 ein. Es addiert das Byte bei 000 200 zu dem bei 000 201 und speichert das Ergebnis bei 000 202. Nimm 005 und 003 als Daten, starte es und lies das Ergebnis.</p><pre class="code">072 200 000   LDA 200\n107           MOV B,A\n072 201 000   LDA 201\n200           ADD B\n062 202 000   STA 202\n166           HLT</pre>', fr: '<p>Entrez le programme ci-dessous à l’adresse 000 000. Il additionne l’octet de 000 200 à celui de 000 201 et range le résultat en 000 202. Prenez 005 et 003 comme données, exécutez et lisez le résultat.</p><pre class="code">072 200 000   LDA 200\n107           MOV B,A\n072 201 000   LDA 201\n200           ADD B\n062 202 000   STA 202\n166           HLT</pre>' },
          a: { pt: '<p>Depois do HLT, examine 000 202: as luzes de dados mostram <b>010</b> (8).</p>', en: '<p>After the HLT, examine 000 202: the data lights show <b>010</b> (8).</p>', de: '<p>Nach dem HLT 000 202 untersuchen: Die Datenlämpchen zeigen <b>010</b> (8).</p>', fr: '<p>Après le HLT, examinez 000 202 : les voyants de données montrent <b>010</b> (8).</p>' },
          steps: [...dep(ADD), ['ADDR', 0o200], ['EXAM'], ['DEP', 5], ['DEPN', 3], ['RESET'], ['RUN', undefined, { pt: 'HLTA acende', en: 'HLTA comes on', de: 'HLTA leuchtet', fr: 'HLTA s’allume' }], ['STOP'], ['ADDR', 0o202], ['EXAM', undefined, { pt: 'D7–D0 = 010', en: 'D7–D0 = 010', de: 'D7–D0 = 010', fr: 'D7–D0 = 010' }]],
          check: { expect: { mem: { '82': 8 }, busD: 8 } }
        },
        {
          id: 'p-sense',
          t: { pt: 'Lendo as sense switches', en: 'Reading the sense switches', de: 'Die Sense-Schalter lesen', fr: 'Lire les sense switches' },
          q: { pt: '<p>O programa <b>333 377 062 200 000 166</b> (IN 377, STA 200, HLT) guarda em 000 200 o valor das chaves A15–A8. Digite-o, ponha 125 nas sense switches, execute e confira.</p>', en: '<p>The program <b>333 377 062 200 000 166</b> (IN 377, STA 200, HLT) stores the value of switches A15–A8 at 000 200. Enter it, set 125 on the sense switches, run it and check.</p>', de: '<p>Das Programm <b>333 377 062 200 000 166</b> (IN 377, STA 200, HLT) speichert den Wert der Schalter A15–A8 bei 000 200. Gib es ein, stelle 125 an den Sense-Schaltern ein, starte und prüfe.</p>', fr: '<p>Le programme <b>333 377 062 200 000 166</b> (IN 377, STA 200, HLT) range en 000 200 la valeur des interrupteurs A15–A8. Entrez-le, mettez 125 sur les sense switches, exécutez et vérifiez.</p>' },
          a: { pt: '<p>125 = 01 010 101: sobem A14, A12, A10 e A8. Depois do RUN, 000 200 contém <b>125</b>.</p>', en: '<p>125 = 01 010 101: A14, A12, A10 and A8 go up. After RUN, 000 200 holds <b>125</b>.</p>', de: '<p>125 = 01 010 101: A14, A12, A10 und A8 nach oben. Nach RUN enthält 000 200 den Wert <b>125</b>.</p>', fr: '<p>125 = 01 010 101 : A14, A12, A10 et A8 en haut. Après RUN, 000 200 contient <b>125</b>.</p>' },
          steps: [...dep(SENSE), ['SENSE', 0o125], ['RESET'], ['RUN'], ['STOP'], ['ADDR', 0o200], ['EXAM', undefined, 'D7–D0 = 125']],
          check: { expect: { mem: { '80': 0o125 }, busD: 0o125 } }
        },
        {
          id: 'p-sum',
          t: { pt: 'Um laço: somar de 1 a 10', en: 'A loop: add 1 to 10', de: 'Eine Schleife: 1 bis 10 addieren', fr: 'Une boucle : additionner de 1 à 10' },
          q: { pt: '<p>Digite e execute: <b>076 000 006 012 200 005 302 004 000 062 200 000 166</b>. O programa soma 10+9+…+1 e guarda em 000 200. Qual valor aparece lá, em octal?</p>', en: '<p>Enter and run: <b>076 000 006 012 200 005 302 004 000 062 200 000 166</b>. The program adds 10+9+…+1 and stores it at 000 200. What value appears there, in octal?</p>', de: '<p>Eingeben und starten: <b>076 000 006 012 200 005 302 004 000 062 200 000 166</b>. Das Programm addiert 10+9+…+1 und speichert die Summe bei 000 200. Welcher Wert steht dort, oktal?</p>', fr: '<p>Entrez et exécutez : <b>076 000 006 012 200 005 302 004 000 062 200 000 166</b>. Le programme additionne 10+9+…+1 et range le total en 000 200. Quelle valeur y trouve-t-on, en octal ?</p>' },
          a: { pt: '<p>A soma é 55 = 00 110 111 = <b>067</b>. O laço é ADD B (200), DCR B (005) e JNZ 000 004 (302 004 000), que volta ao ADD enquanto B não chega a zero.</p>', en: '<p>The sum is 55 = 00 110 111 = <b>067</b>. The loop is ADD B (200), DCR B (005) and JNZ 000 004 (302 004 000), which jumps back to the ADD until B reaches zero.</p>', de: '<p>Die Summe ist 55 = 00 110 111 = <b>067</b>. Die Schleife besteht aus ADD B (200), DCR B (005) und JNZ 000 004 (302 004 000), das zum ADD zurückspringt, bis B null ist.</p>', fr: '<p>La somme vaut 55 = 00 110 111 = <b>067</b>. La boucle est ADD B (200), DCR B (005) et JNZ 000 004 (302 004 000), qui revient à l’ADD tant que B n’est pas nul.</p>' },
          steps: [...dep(SUM), ['RESET'], ['RUN'], ['STOP'], ['ADDR', 0o200], ['EXAM', undefined, 'D7–D0 = 067']],
          check: { expect: { mem: { '80': 55 } } }
        },
        {
          id: 'p-step',
          t: { pt: 'Passo a passo', en: 'Single stepping', de: 'Einzelschritt', fr: 'Pas à pas' },
          q: { pt: '<p>Grave <b>076 005 074 166</b> (MVI A,005; INR A; HLT) em 000 000, acione RESET e depois SINGLE STEP algumas vezes. Em que ciclos a luz M1 acende? O que as luzes mostram logo após o RESET e depois do primeiro passo?</p>', en: '<p>Store <b>076 005 074 166</b> (MVI A,005; INR A; HLT) at 000 000, press RESET and then SINGLE STEP a few times. On which cycles does the M1 light come on? What do the lights show right after RESET, and after the first step?</p>', de: '<p>Speichere <b>076 005 074 166</b> (MVI A,005; INR A; HLT) bei 000 000, betätige RESET und dann einige Male SINGLE STEP. In welchen Zyklen leuchtet M1? Was zeigen die Lämpchen direkt nach RESET und nach dem ersten Schritt?</p>', fr: '<p>Rangez <b>076 005 074 166</b> (MVI A,005 ; INR A ; HLT) en 000 000, actionnez RESET puis plusieurs fois SINGLE STEP. À quels cycles le voyant M1 s’allume-t-il ? Que montrent les voyants juste après RESET, puis après le premier pas ?</p>' },
          a: { pt: '<p>M1 acende quando o processador busca o código de uma instrução: em 000 000 (076), em 000 002 (074) e em 000 003 (166). Logo após o RESET as luzes já mostram a primeira busca: 000 000, dados 076, M1 acesa. O primeiro SINGLE STEP termina esse ciclo e mostra o seguinte, a leitura do operando em 000 001: dados <b>005</b>, MEMR acesa e M1 apagada.</p>', en: '<p>M1 lights whenever the processor fetches an instruction code: at 000 000 (076), at 000 002 (074) and at 000 003 (166). Right after RESET the lights already show the first fetch: 000 000, data 076, M1 on. The first SINGLE STEP finishes that cycle and shows the next one, the operand read at 000 001: data <b>005</b>, MEMR on and M1 off.</p>', de: '<p>M1 leuchtet, wenn der Prozessor einen Befehlscode holt: bei 000 000 (076), 000 002 (074) und 000 003 (166). Direkt nach RESET zeigen die Lämpchen schon den ersten Holzyklus: 000 000, Daten 076, M1 an. Der erste SINGLE STEP beendet diesen Zyklus und zeigt den nächsten, das Lesen des Operanden bei 000 001: Daten <b>005</b>, MEMR an, M1 aus.</p>', fr: '<p>M1 s’allume chaque fois que le processeur va chercher un code d’instruction : en 000 000 (076), 000 002 (074) et 000 003 (166). Juste après RESET, les voyants montrent déjà la première recherche : 000 000, données 076, M1 allumé. Le premier SINGLE STEP termine ce cycle et montre le suivant, la lecture de l’opérande en 000 001 : données <b>005</b>, MEMR allumé et M1 éteint.</p>' },
          steps: [...dep([0o76, 5, 0o74, 0o166]), ['RESET', undefined, 'M1 · 000 000 · 076'], ['STEP', undefined, 'MEMR · 000 001 · 005']],
          check: { expect: { busA: 1, busD: 5 } }
        }
      ]
    },
    {
      id: 'more',
      title: { pt: 'PROTECT, RESET e Kill the Bit', en: 'PROTECT, RESET and Kill the Bit', de: 'PROTECT, RESET und Kill the Bit', fr: 'PROTECT, RESET et Kill the Bit' },
      teach: {
        pt: '<p><b>PROTECT</b> trava contra escrita o bloco de 1 KB que contém o endereço das luzes; a luz PROT acende quando você examina um endereço protegido. Um DEPOSIT num bloco protegido não muda nada: é a proteção contra o dedo distraído. <b>UNPROTECT</b> destrava.</p><p><b>RESET</b> devolve o processador ao endereço 000 000 sem apagar a memória; <b>CLR</b> reinicia as placas de entrada e saída. Com isso você já pode digitar o jogo mais famoso do Altair, o <b>Kill the Bit</b>, de 24 bytes: uma luz corre pelas lâmpadas A15–A8 e você precisa “matá-la” virando a chave certa no momento em que a luz passa.</p>',
        en: '<p><b>PROTECT</b> write-protects the 1 KB block that contains the address on the lights; the PROT light comes on when you examine a protected address. A DEPOSIT into a protected block changes nothing: it guards against a careless finger. <b>UNPROTECT</b> releases it.</p><p><b>RESET</b> sends the processor back to address 000 000 without clearing memory; <b>CLR</b> resets the input/output boards. You can now enter the Altair’s most famous game, the 24-byte <b>Kill the Bit</b>: a light runs across lamps A15–A8 and you must “kill” it by flipping the right switch just as it passes.</p>',
        de: '<p><b>PROTECT</b> schützt den 1-KB-Block, der die angezeigte Adresse enthält, vor dem Beschreiben; das Lämpchen PROT leuchtet, wenn man eine geschützte Adresse untersucht. Ein DEPOSIT in einen geschützten Block ändert nichts: Schutz vor dem unachtsamen Finger. <b>UNPROTECT</b> hebt ihn auf.</p><p><b>RESET</b> setzt den Prozessor auf Adresse 000 000 zurück, ohne den Speicher zu löschen; <b>CLR</b> setzt die Ein-/Ausgabekarten zurück. Jetzt kannst du das berühmteste Spiel des Altair eintasten, das 24 Byte lange <b>Kill the Bit</b>: Ein Licht läuft über A15–A8, und du musst es „töten“, indem du genau im richtigen Moment den passenden Schalter umlegst.</p>',
        fr: '<p><b>PROTECT</b> protège en écriture le bloc de 1 Ko qui contient l’adresse affichée ; le voyant PROT s’allume quand on examine une adresse protégée. Un DEPOSIT dans un bloc protégé ne change rien : c’est la garde contre le doigt distrait. <b>UNPROTECT</b> la lève.</p><p><b>RESET</b> ramène le processeur à l’adresse 000 000 sans effacer la mémoire ; <b>CLR</b> réinitialise les cartes d’entrée-sortie. Vous pouvez maintenant entrer le jeu le plus célèbre de l’Altair, <b>Kill the Bit</b>, en 24 octets : une lumière court sur A15–A8 et il faut la « tuer » en basculant le bon interrupteur au moment où elle passe.</p>'
      },
      exercises: [
        {
          id: 'p-protect',
          t: { pt: 'Proteger a memória', en: 'Protecting memory', de: 'Speicher schützen', fr: 'Protéger la mémoire' },
          q: { pt: '<p>Proteja o bloco que contém 000 000 e tente gravar 111 nesse endereço. O que acontece?</p>', en: '<p>Protect the block that contains 000 000 and try to store 111 at that address. What happens?</p>', de: '<p>Schütze den Block mit 000 000 und versuche, dort 111 zu speichern. Was passiert?</p>', fr: '<p>Protégez le bloc qui contient 000 000 et essayez d’y ranger 111. Que se passe-t-il ?</p>' },
          a: { pt: '<p>A luz PROT acende e o DEPOSIT é ignorado: a memória continua como estava.</p>', en: '<p>The PROT light comes on and the DEPOSIT is ignored: memory stays as it was.</p>', de: '<p>PROT leuchtet, und das DEPOSIT wird ignoriert: Der Speicher bleibt unverändert.</p>', fr: '<p>Le voyant PROT s’allume et le DEPOSIT est ignoré : la mémoire reste telle quelle.</p>' },
          steps: [['ADDR', 0], ['EXAM'], ['PROT', undefined, 'PROT'], ['DEP', 0o111]],
          check: { expect: { mem: { '0': 0 }, prot: { 0: true } } }
        },
        {
          id: 'p-unprotect',
          t: { pt: 'Liberar a memória', en: 'Releasing memory', de: 'Speicher freigeben', fr: 'Libérer la mémoire' },
          q: { pt: '<p>Continue do exercício anterior: libere o bloco e grave 111 em 000 000.</p>', en: '<p>Continue from the previous exercise: release the block and store 111 at 000 000.</p>', de: '<p>Fortsetzung der vorigen Übung: Gib den Block frei und speichere 111 bei 000 000.</p>', fr: '<p>Suite de l’exercice précédent : libérez le bloc et rangez 111 en 000 000.</p>' },
          a: { pt: '<p>UNPROTECT com o endereço do bloco nas luzes, depois DEPOSIT.</p>', en: '<p>UNPROTECT with the block address on the lights, then DEPOSIT.</p>', de: '<p>UNPROTECT mit der Blockadresse in den Lämpchen, dann DEPOSIT.</p>', fr: '<p>UNPROTECT avec l’adresse du bloc sur les voyants, puis DEPOSIT.</p>' },
          steps: [['ADDR', 0], ['EXAM'], ['PROT'], ['UNPROT'], ['DEP', 0o111]],
          check: { expect: { mem: { '0': 0o111 }, prot: { 0: false } } }
        },
        {
          id: 'p-killbit',
          t: { pt: 'Digitar o Kill the Bit', en: 'Enter Kill the Bit', de: 'Kill the Bit eintasten', fr: 'Entrer Kill the Bit' },
          q: { pt: '<p>Digite os 24 bytes do Kill the Bit (Dean McDaniel, 1975) a partir de 000 000, execute e jogue. Os bytes, em octal: <b>041 000 000 026 200 001 016 000 032 032 032 032 011 322 010 000 333 377 252 017 127 303 010 000</b>.</p>', en: '<p>Enter the 24 bytes of Kill the Bit (Dean McDaniel, 1975) starting at 000 000, run it and play. The bytes, in octal: <b>041 000 000 026 200 001 016 000 032 032 032 032 011 322 010 000 333 377 252 017 127 303 010 000</b>.</p>', de: '<p>Gib die 24 Bytes von Kill the Bit (Dean McDaniel, 1975) ab 000 000 ein, starte und spiele. Die Bytes oktal: <b>041 000 000 026 200 001 016 000 032 032 032 032 011 322 010 000 333 377 252 017 127 303 010 000</b>.</p>', fr: '<p>Entrez les 24 octets de Kill the Bit (Dean McDaniel, 1975) à partir de 000 000, exécutez et jouez. Les octets, en octal : <b>041 000 000 026 200 001 016 000 032 032 032 032 011 322 010 000 333 377 252 017 127 303 010 000</b>.</p>' },
          a: { pt: '<p>Depois do RUN, uma luz corre por A15–A8. Vire a sense switch embaixo dela quando ela passar (para cima e de volta): a luz apaga. Errar o momento acende uma luz nova. Desligar o SAFE SWITCH ajuda muito.</p>', en: '<p>After RUN, a light runs across A15–A8. Flip the sense switch under it as it passes (up and back): the light goes out. Mistiming lights a new one. Turning the SAFE SWITCH off helps a lot.</p>', de: '<p>Nach RUN läuft ein Licht über A15–A8. Lege den Sense-Schalter darunter um, wenn es vorbeikommt (hoch und zurück): Das Licht erlischt. Falsches Timing erzeugt ein neues Licht. Den SAFE SWITCH auszuschalten hilft sehr.</p>', fr: '<p>Après RUN, une lumière court sur A15–A8. Basculez la sense switch sous elle quand elle passe (en haut puis retour) : la lumière s’éteint. Un mauvais moment en allume une nouvelle. Mettre le SAFE SWITCH sur arrêt aide beaucoup.</p>' },
          steps: [...dep(KB), ['RESET'], ['RUN']],
          check: { expect: { mem: { '0': KB }, running: true } }
        },
        {
          id: 'p-speed',
          t: { pt: 'Mudando a velocidade do jogo', en: 'Changing the game speed', de: 'Das Spieltempo ändern', fr: 'Changer la vitesse du jeu' },
          q: { pt: '<p>No Kill the Bit, o byte em 000 006 (016) decide a velocidade: quanto maior, mais rápido. Deixe o jogo mais rápido trocando-o por 030, sem redigitar o resto.</p>', en: '<p>In Kill the Bit, the byte at 000 006 (016) sets the speed: the larger, the faster. Make the game faster by changing it to 030 without re-entering the rest.</p>', de: '<p>Bei Kill the Bit bestimmt das Byte bei 000 006 (016) das Tempo: je größer, desto schneller. Mach das Spiel schneller, indem du es auf 030 änderst, ohne den Rest neu einzugeben.</p>', fr: '<p>Dans Kill the Bit, l’octet en 000 006 (016) fixe la vitesse : plus il est grand, plus c’est rapide. Accélérez le jeu en le remplaçant par 030 sans tout retaper.</p>' },
          a: { pt: '<p>Pare o jogo, examine 000 006, deposite 030 e rode de novo a partir de 000 000.</p>', en: '<p>Stop the game, examine 000 006, deposit 030 and run again from 000 000.</p>', de: '<p>Spiel anhalten, 000 006 untersuchen, 030 eingeben und ab 000 000 neu starten.</p>', fr: '<p>Arrêtez le jeu, examinez 000 006, déposez 030 et relancez depuis 000 000.</p>' },
          steps: [['STOP'], ['ADDR', 6], ['EXAM'], ['DEP', 0o30], ['RESET'], ['RUN']],
          check: { init: { '0': KB }, expect: { mem: { '6': 0o30 }, running: true } }
        },
        {
          id: 'p-reset',
          t: { pt: 'RESET não apaga a memória', en: 'RESET does not clear memory', de: 'RESET löscht den Speicher nicht', fr: 'RESET n’efface pas la mémoire' },
          q: { pt: '<p>Com o Kill the Bit rodando, acione STOP e depois RESET. Para onde vão as luzes de endereço? O programa continua na memória?</p>', en: '<p>With Kill the Bit running, press STOP and then RESET. Where do the address lights go? Is the program still in memory?</p>', de: '<p>Während Kill the Bit läuft: STOP, dann RESET. Was zeigen die Adresslämpchen? Ist das Programm noch im Speicher?</p>', fr: '<p>Kill the Bit en marche, actionnez STOP puis RESET. Que montrent les voyants d’adresse ? Le programme est-il toujours en mémoire ?</p>' },
          a: { pt: '<p>As luzes de endereço apagam todas: o processador volta para 000 000. A memória fica intacta; basta RUN para jogar de novo.</p>', en: '<p>All address lights go dark: the processor is back at 000 000. Memory is untouched; RUN plays again.</p>', de: '<p>Alle Adresslämpchen erlöschen: Der Prozessor steht wieder bei 000 000. Der Speicher bleibt unverändert; RUN startet das Spiel erneut.</p>', fr: '<p>Tous les voyants d’adresse s’éteignent : le processeur est revenu en 000 000. La mémoire est intacte ; RUN relance le jeu.</p>' },
          steps: [['RESET'], ['RUN'], ['STOP'], ['RESET']],
          check: { init: { '0': KB }, expect: { pc: 0, busA: 0, mem: { '0': KB } } }
        }
      ]
    }
  ]
};
