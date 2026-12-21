// UI strings added in version 1.1: safe switch, support dialog, credits, games, workbooks.
(function (A8) {
  'use strict';
  const S = A8.I18N.S;
  const GH = 'https://github.com/LucasGLGoncalves/';
  const SITE = 'https://altairsimulator.com/';
  Object.assign(S.pt, {
    'top.safe': 'SAFE SWITCH', 'top.on': 'LIG', 'top.off2': 'DESL',
    'safe.tip': 'Safe switch LIGADO: para mudar uma chave do painel, clique, segure e arraste até a posição desejada (evita toques acidentais).\nDESLIGADO: as chaves mudam na hora, com um clique — ideal para jogos como Kill the Bit.\nA chave POWER sempre pede clique e segure.',
    'safe.on': 'Safe switch ligado: clique, segure e arraste.', 'safe.off': 'Safe switch desligado: as chaves mudam com um clique.',
    'sw.instant': 'clique para mudar', 'sw.powerHold': 'clique e segure (sempre)',
    'top.support': 'Apoie o criador',
    'sup.title': 'Apoie o criador',
    'sup.intro': 'Este simulador é gratuito, sem anúncios, e foi feito por hobby. Se ele te ajudou a aprender ou te divertiu, você pode apoiar o criador com uma doação de qualquer valor.',
    'sup.kofi': 'Apoiar no Ko-fi', 'sup.back': 'Voltar', 'sup.pixBtn': 'Pix', 'sup.pixLink': 'Pagar pelo link do Nubank', 'sup.paypal': 'Doar com PayPal', 'sup.payoneer': 'Doar com Payoneer', 'sup.pix': 'Pix',
    'sup.pixHelp': 'Abra o app do seu banco, escolha Pix e leia o QR code, ou use o Pix copia e cola:',
    'sup.key': 'Chave Pix', 'sup.copy': 'Copiar', 'sup.copied': 'Copiado!', 'sup.copyFail': 'Selecione o texto e copie manualmente.',
    'sup.none': 'Os meios de doação ainda não foram configurados nesta cópia do simulador.',
    'sup.thanks': 'Obrigado pelo apoio!', 'sup.github': 'Código-fonte e outros projetos no GitHub',
    'menu.credit': 'Criado por Lucas Gonçalves', 'menu.github': 'github.com/LucasGLGoncalves',
    'menu.workbooks': 'CADERNOS DE EXERCÍCIOS', 'menu.workbooksHint': 'Abrem em nova guia, no idioma escolhido.',
    'wb.panel': 'Painel de luzes', 'wb.machine': 'Linguagem de máquina', 'wb.asm': 'Assembly 8080', 'wb.basic': 'BASIC', 'wb.tape': 'Fita perfurada',
    'lib.games': 'Jogos da época', 'lib.gPanel': 'No painel de luzes', 'lib.gTerm': 'No terminal de fósforo (BASIC)', 'lib.gVdm': 'No monitor VDM-1', 'lib.play': 'Jogar',
    'msg.playing': 'Carregando {0}…', 'msg.vdmOff': 'Ative a placa VDM-1 no menu Barramento.',
    'game.killbit': 'acerte o bit que corre nas luzes (1975)', 'game.pong': 'squash: rebata a bola com a chave A15', 'game.simon': 'repita a sequência de luzes', 'game.react': 'mede seu tempo de reação',
    'game.life': 'o Jogo da Vida de Conway (1970)',
    'game.TREK': 'guerra espacial à moda de 1971', 'game.LUNAR': 'pouse o módulo na Lua', 'game.WUMPUS': 'caçada numa caverna de 20 salas', 'game.HAMURABI': 'governe a Suméria por dez anos', 'game.BAGELS': 'adivinhe o número pelas pistas', 'game.MATCHES': '23 palitos: não pegue o último',
    'about.html': '<p><b>Simulador do MITS Altair 8800</b> — CPU Intel 8080 emulada ciclo a ciclo, painel frontal com chaves e LEDs funcionais e periféricos da época.</p><p><b>Criado por Lucas Gonçalves</b> · <a href="' + GH + '" target="_blank" rel="noopener">github.com/LucasGLGoncalves</a> · <a href="' + SITE + '" target="_blank" rel="noopener">altairsimulator.com</a></p><p>Estética inspirada em jogos de pixel art. Letreiro e arte próprios; sem logotipos de fabricantes.</p><p>Software incluso: TINY BASIC 8800, MONITOR 8800, carregadores, PROM de boot e jogos escritos para este simulador. KILL THE BIT: Dean McDaniel, 1975. Fonte 5×7 derivada da Adafruit-GFX (licença BSD).</p><p>Feito para estudo e hobby.</p>'
  });
  Object.assign(S.en, {
    'top.safe': 'SAFE SWITCH', 'top.on': 'ON', 'top.off2': 'OFF',
    'safe.tip': 'Safe switch ON: to change a panel switch, click, hold and drag it to the position you want (prevents accidental flips).\nOFF: switches change at once, with one click — ideal for games such as Kill the Bit.\nThe POWER switch always needs click and hold.',
    'safe.on': 'Safe switch on: click, hold and drag.', 'safe.off': 'Safe switch off: switches change with one click.',
    'sw.instant': 'click to change', 'sw.powerHold': 'click and hold (always)',
    'top.support': 'Support the creator',
    'sup.title': 'Support the creator',
    'sup.intro': 'This simulator is free, has no ads and was made as a hobby. If it helped you learn or gave you some fun, you can support its creator with a donation of any amount.',
    'sup.kofi': 'Support on Ko-fi', 'sup.back': 'Back', 'sup.pixBtn': 'Pix (Brazil)', 'sup.pixLink': 'Pay with the Nubank link', 'sup.paypal': 'Donate with PayPal', 'sup.payoneer': 'Donate with Payoneer', 'sup.pix': 'Pix (Brazil)',
    'sup.pixHelp': 'Open your bank app, choose Pix and scan the QR code, or use Pix copy-and-paste:',
    'sup.key': 'Pix key', 'sup.copy': 'Copy', 'sup.copied': 'Copied!', 'sup.copyFail': 'Select the text and copy it by hand.',
    'sup.none': 'Donation methods have not been set up in this copy of the simulator yet.',
    'sup.thanks': 'Thank you for your support!', 'sup.github': 'Source code and other projects on GitHub',
    'menu.credit': 'Created by Lucas Gonçalves', 'menu.github': 'github.com/LucasGLGoncalves',
    'menu.workbooks': 'WORKBOOKS', 'menu.workbooksHint': 'They open in a new tab, in the chosen language.',
    'wb.panel': 'Front panel', 'wb.machine': 'Machine language', 'wb.asm': '8080 assembly', 'wb.basic': 'BASIC', 'wb.tape': 'Punched tape',
    'lib.games': 'Games of the era', 'lib.gPanel': 'On the front-panel lights', 'lib.gTerm': 'On the phosphor terminal (BASIC)', 'lib.gVdm': 'On the VDM-1 monitor', 'lib.play': 'Play',
    'msg.playing': 'Loading {0}…', 'msg.vdmOff': 'Enable the VDM-1 board in the Bus menu.',
    'game.killbit': 'hit the bit running across the lights (1975)', 'game.pong': 'squash: hit the ball back with switch A15', 'game.simon': 'repeat the sequence of lights', 'game.react': 'measures your reaction time',
    'game.life': 'Conway’s Game of Life (1970)',
    'game.TREK': '1971-style space war', 'game.LUNAR': 'land the module on the Moon', 'game.WUMPUS': 'a hunt in a cave of 20 rooms', 'game.HAMURABI': 'rule Sumer for ten years', 'game.BAGELS': 'guess the number from clues', 'game.MATCHES': '23 matches: don’t take the last',
    'about.html': '<p><b>MITS Altair 8800 simulator</b> — Intel 8080 CPU emulated cycle by cycle, a working front panel with switches and LEDs, and period peripherals.</p><p><b>Created by Lucas Gonçalves</b> · <a href="' + GH + '" target="_blank" rel="noopener">github.com/LucasGLGoncalves</a> · <a href="' + SITE + '" target="_blank" rel="noopener">altairsimulator.com</a></p><p>Look inspired by pixel-art games. Own lettering and artwork; no manufacturer logos.</p><p>Included software: TINY BASIC 8800, MONITOR 8800, loaders, boot PROM and games written for this simulator. KILL THE BIT: Dean McDaniel, 1975. 5×7 font derived from Adafruit-GFX (BSD license).</p><p>Made for study and hobby.</p>'
  });
  Object.assign(S.de, {
    'top.safe': 'SAFE SWITCH', 'top.on': 'EIN', 'top.off2': 'AUS',
    'safe.tip': 'Safe Switch EIN: Um einen Schalter der Frontplatte zu bewegen, klicken, halten und in die gewünschte Stellung ziehen (verhindert versehentliches Umlegen).\nAUS: Die Schalter wechseln sofort mit einem Klick – ideal für Spiele wie Kill the Bit.\nDer POWER-Schalter verlangt immer Klicken und Halten.',
    'safe.on': 'Safe Switch ein: klicken, halten und ziehen.', 'safe.off': 'Safe Switch aus: Schalter wechseln mit einem Klick.',
    'sw.instant': 'zum Umlegen klicken', 'sw.powerHold': 'klicken und halten (immer)',
    'top.support': 'Den Entwickler unterstützen',
    'sup.title': 'Den Entwickler unterstützen',
    'sup.intro': 'Dieser Simulator ist kostenlos, ohne Werbung und als Hobby entstanden. Wenn er dir beim Lernen geholfen oder Spaß gemacht hat, kannst du seinen Entwickler mit einer Spende in beliebiger Höhe unterstützen.',
    'sup.kofi': 'Auf Ko-fi unterstützen', 'sup.back': 'Zurück', 'sup.pixBtn': 'Pix (Brasilien)', 'sup.pixLink': 'Über den Nubank-Link zahlen', 'sup.paypal': 'Mit PayPal spenden', 'sup.payoneer': 'Mit Payoneer spenden', 'sup.pix': 'Pix (Brasilien)',
    'sup.pixHelp': 'Öffne deine Banking-App, wähle Pix und scanne den QR-Code oder nutze Pix „Copia e Cola“:',
    'sup.key': 'Pix-Schlüssel', 'sup.copy': 'Kopieren', 'sup.copied': 'Kopiert!', 'sup.copyFail': 'Text markieren und von Hand kopieren.',
    'sup.none': 'In dieser Kopie des Simulators sind noch keine Spendenwege eingerichtet.',
    'sup.thanks': 'Danke für deine Unterstützung!', 'sup.github': 'Quellcode und weitere Projekte auf GitHub',
    'menu.credit': 'Erstellt von Lucas Gonçalves', 'menu.github': 'github.com/LucasGLGoncalves',
    'menu.workbooks': 'ÜBUNGSHEFTE', 'menu.workbooksHint': 'Öffnen sich in einem neuen Tab, in der gewählten Sprache.',
    'wb.panel': 'Frontplatte', 'wb.machine': 'Maschinensprache', 'wb.asm': '8080-Assembler', 'wb.basic': 'BASIC', 'wb.tape': 'Lochstreifen',
    'lib.games': 'Spiele der Zeit', 'lib.gPanel': 'Auf den Lämpchen der Frontplatte', 'lib.gTerm': 'Am Phosphor-Terminal (BASIC)', 'lib.gVdm': 'Am VDM-1-Monitor', 'lib.play': 'Spielen',
    'msg.playing': '{0} wird geladen…', 'msg.vdmOff': 'Aktiviere die VDM-1-Karte im Menü Bus.',
    'game.killbit': 'triff das laufende Bit (1975)', 'game.pong': 'Squash: Ball mit Schalter A15 zurückschlagen', 'game.simon': 'wiederhole die Lichterfolge', 'game.react': 'misst deine Reaktionszeit',
    'game.life': 'Conways Spiel des Lebens (1970)',
    'game.TREK': 'Weltraumkrieg im Stil von 1971', 'game.LUNAR': 'lande die Fähre auf dem Mond', 'game.WUMPUS': 'Jagd in einer Höhle mit 20 Räumen', 'game.HAMURABI': 'regiere Sumer zehn Jahre lang', 'game.BAGELS': 'errate die Zahl mit Hinweisen', 'game.MATCHES': '23 Hölzer: nimm nicht das letzte',
    'about.html': '<p><b>MITS-Altair-8800-Simulator</b> — Intel-8080-CPU zyklusgenau emuliert, funktionierende Frontplatte mit Schaltern und LEDs sowie zeitgenössische Peripherie.</p><p><b>Erstellt von Lucas Gonçalves</b> · <a href="' + GH + '" target="_blank" rel="noopener">github.com/LucasGLGoncalves</a> · <a href="' + SITE + '" target="_blank" rel="noopener">altairsimulator.com</a></p><p>Optik angelehnt an Pixel-Art-Spiele. Eigene Beschriftung und Grafik; keine Herstellerlogos.</p><p>Enthaltene Software: TINY BASIC 8800, MONITOR 8800, Lader, Boot-PROM und Spiele, eigens für diesen Simulator geschrieben. KILL THE BIT: Dean McDaniel, 1975. 5×7-Schrift nach Adafruit-GFX (BSD-Lizenz).</p><p>Zum Lernen und als Hobby.</p>'
  });
  Object.assign(S.fr, {
    'top.safe': 'SAFE SWITCH', 'top.on': 'MAR', 'top.off2': 'ARR',
    'safe.tip': 'Safe switch EN MARCHE : pour changer un interrupteur de la face avant, cliquez, maintenez et faites glisser jusqu’à la position voulue (évite les gestes accidentels).\nARRÊTÉ : les interrupteurs changent tout de suite, d’un clic — idéal pour des jeux comme Kill the Bit.\nL’interrupteur POWER demande toujours cliquer et maintenir.',
    'safe.on': 'Safe switch en marche : cliquer, maintenir et glisser.', 'safe.off': 'Safe switch arrêté : les interrupteurs changent d’un clic.',
    'sw.instant': 'cliquer pour changer', 'sw.powerHold': 'cliquer et maintenir (toujours)',
    'top.support': 'Soutenir le créateur',
    'sup.title': 'Soutenir le créateur',
    'sup.intro': 'Ce simulateur est gratuit, sans publicité, et a été fait par passion. S’il vous a aidé à apprendre ou vous a amusé, vous pouvez soutenir son créateur par un don du montant de votre choix.',
    'sup.kofi': 'Soutenir sur Ko-fi', 'sup.back': 'Retour', 'sup.pixBtn': 'Pix (Brésil)', 'sup.pixLink': 'Payer avec le lien Nubank', 'sup.paypal': 'Faire un don avec PayPal', 'sup.payoneer': 'Faire un don avec Payoneer', 'sup.pix': 'Pix (Brésil)',
    'sup.pixHelp': 'Ouvrez l’application de votre banque, choisissez Pix et lisez le QR code, ou utilisez le Pix « copia e cola » :',
    'sup.key': 'Clé Pix', 'sup.copy': 'Copier', 'sup.copied': 'Copié !', 'sup.copyFail': 'Sélectionnez le texte et copiez-le à la main.',
    'sup.none': 'Les moyens de don ne sont pas encore configurés dans cette copie du simulateur.',
    'sup.thanks': 'Merci pour votre soutien !', 'sup.github': 'Code source et autres projets sur GitHub',
    'menu.credit': 'Créé par Lucas Gonçalves', 'menu.github': 'github.com/LucasGLGoncalves',
    'menu.workbooks': 'CAHIERS D’EXERCICES', 'menu.workbooksHint': 'Ils s’ouvrent dans un nouvel onglet, dans la langue choisie.',
    'wb.panel': 'Face avant', 'wb.machine': 'Langage machine', 'wb.asm': 'Assembleur 8080', 'wb.basic': 'BASIC', 'wb.tape': 'Ruban perforé',
    'lib.games': 'Jeux de l’époque', 'lib.gPanel': 'Sur les voyants de la face avant', 'lib.gTerm': 'Sur le terminal à phosphore (BASIC)', 'lib.gVdm': 'Sur le moniteur VDM-1', 'lib.play': 'Jouer',
    'msg.playing': 'Chargement de {0}…', 'msg.vdmOff': 'Activez la carte VDM-1 dans le menu Bus.',
    'game.killbit': 'touchez le bit qui court sur les voyants (1975)', 'game.pong': 'squash : renvoyez la balle avec l’interrupteur A15', 'game.simon': 'répétez la suite de voyants', 'game.react': 'mesure votre temps de réaction',
    'game.life': 'le Jeu de la vie de Conway (1970)',
    'game.TREK': 'guerre spatiale façon 1971', 'game.LUNAR': 'posez le module sur la Lune', 'game.WUMPUS': 'chasse dans une grotte de 20 salles', 'game.HAMURABI': 'gouvernez Sumer pendant dix ans', 'game.BAGELS': 'devinez le nombre grâce aux indices', 'game.MATCHES': '23 allumettes : ne prenez pas la dernière',
    'about.html': '<p><b>Simulateur MITS Altair 8800</b> — processeur Intel 8080 émulé cycle par cycle, face avant fonctionnelle avec interrupteurs et LED, et périphériques d’époque.</p><p><b>Créé par Lucas Gonçalves</b> · <a href="' + GH + '" target="_blank" rel="noopener">github.com/LucasGLGoncalves</a> · <a href="' + SITE + '" target="_blank" rel="noopener">altairsimulator.com</a></p><p>Style inspiré des jeux en pixel art. Lettrage et graphismes originaux ; aucun logo de fabricant.</p><p>Logiciels fournis : TINY BASIC 8800, MONITOR 8800, chargeurs, PROM d’amorçage et jeux écrits pour ce simulateur. KILL THE BIT : Dean McDaniel, 1975. Police 5×7 dérivée d’Adafruit-GFX (licence BSD).</p><p>Pour l’étude et le loisir.</p>'
  });
})(globalThis.A8 = globalThis.A8 || {});
