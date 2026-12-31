// A história, contada em conversas (sem tela nem jogo): o que cada pessoa escreve, quando a mensagem chega e o que já foi lido. Testada em historia.test.mjs
// O roteiro está em historia/conversas.md, e o teste confere se as falas são as mesmas: mudou uma, mude a outra
import { diz } from './idioma.js';

// face = retrato de sempre, em retratos/<face>.webp, sem fundo (historia/recortar.py); sem ele aparece a inicial do nome
const FELIX = diz('Tio Felix'), MOURA = diz('Delegada Moura'), UNKNOWN = diz('Número desconhecido');
export const PEOPLE = {
  Yan: { color: '#e0483a', face: 'yan-serio' }, Graxa: { color: '#6fa3e8', face: 'graxa-feliz' }, Dominguez: { color: '#b7a58c', face: 'dominguez-neutro' },
  Radio: { color: '#e3c45a', face: 'radio-idle' }, Roberto: { color: '#c9a24a', face: 'roberto-tranquilo' },
  Navalha: { color: '#ff2e93', face: 'navalha' }, Neblina: { color: '#35d0ff', face: 'neblina' }, Faísca: { color: '#7be000', face: 'faisca' },
  [MOURA]: { color: '#8fa0c8', face: 'moura-seria' }, [FELIX]: { color: '#c98a5a', face: 'felix-serio' }, [UNKNOWN]: { color: '#8a90a6' },
  Estivador: { color: '#ff7a1a', face: 'estivador' }, Vitrine: { color: '#ff5fc4', face: 'vitrine' }, Relíquia: { color: '#e2c08d', face: 'reliquia' }, Lanterna: { color: '#ff4a26', face: 'lanterna' }, Maresia: { color: '#3fe0d0', face: 'maresia' },
  Martelo: { color: '#ff5b4d', face: 'martelo' }, Serrano: { color: '#8fd16a', face: 'serrano' }, Vácuo: { color: '#a78bff', face: 'vacuo' }, Compasso: { color: '#f2f3f5', face: 'compasso' },
};
export const ME = 'Yan', GROUP = 'Carter City 🏁';

// Na ordem em que chegam. id = o número em conversas.md, e é o que fica salvo: não mude. n = quantos chefes já precisam ter contado a sua parte; when = o que mais precisa ter acontecido;
// skip = não segura as seguintes se não chegar. lines = [quem (null = aviso do grupo), texto, retrato, 'draft' (não enviada) ou o nome de uma foto]; ask = [o que Yan responde, a resposta, retrato, retrato de Yan];
// more = o que vem depois da resposta; then = o nome da conversa depois de lida. Todas chegam só com Yan no carro, na cidade: na garagem ninguém escreve
export const CHATS = [
  { id: '1.1', from: 'Graxa', lines: [
    ['Graxa', diz('Yan? Aqui é o Hugo. Todo mundo me chama de Graxa.')],
    ['Graxa', diz('Trabalhei com seu tio Felix a vida inteira. A Boxe 9 agora é sua.'), 'graxa-preocupado'],
    ['Graxa', diz('O carro tá pronto. Era o que ele mais cuidava.')],
  ], ask: [
    [diz('Cadê o meu tio?'), diz('Se eu soubesse, não estava falando por mensagem. Dirige primeiro. Depois a gente conversa.'), 'graxa-preocupado'],
    [diz('O carro anda bem?'), diz('Anda. Mas não é o motor que ganha corrida aqui, é a linha. Felix repetia isso todo dia.')],
  ] },
  { id: '1.2', from: 'Dominguez', lines: [
    ['Dominguez', diz('Boa noite, senhor Yan. Falo em nome do senhor Roberto.')],
    ['Dominguez', diz('Meus parabéns pela garagem. E meus pêsames pela dívida.')],
    ['Dominguez', diz('R$ 90.000. Felix assinou, o senhor herdou.')],
  ], ask: [
    [diz('Não assinei nada.'), diz('Ninguém assina a família, senhor Yan. Mesmo assim ela vem.')],
    [diz('E se eu não pagar?'), diz('Aí a Boxe 9 muda de dono. O café daí é bom, eu sentiria falta.')],
  ] },
  { id: '1.3', from: 'Radio', lines: [
    ['Radio', diz('YAN! Miguel Zaragoza, mas pode chamar de Radio')],
    ['Radio', diz('se tem racha em Carter City, fui eu que marquei')],
    ['Radio', diz('seu tio era lenda. bora ver se é de família?')],
  ] },
  { id: '1.4', from: GROUP, when: c => c.raced, lines: [
    ['Radio', diz('gente, Yan. da Boxe 9')],
    ['Navalha', diz('Boxe 9? Achei que tinha fechado.')],
    ['Faísca', diz('CARRO DO FELIX!!! eu vi passando!!!')],
    ['Neblina', diz('Freia parecido com ele.')],
    ['Navalha', diz('Parecido não é igual.')],
  ] },
  { id: '1.5', from: 'Graxa', when: c => c.raced, lines: [
    ['Graxa', diz('Vi sua corrida. Fazia tempo que eu não via aquela linha.')],
    ['Graxa', diz('São nove chefes na cidade. Radio paga R$ 10.000 da dívida por cada um que cair.')],
    ['Graxa', diz('Olha pro morro. O letreiro apagou na noite em que Felix sumiu.'), 'graxa-preocupado'],
  ] },
  { id: '1.6', from: 'Roberto', when: c => c.raced, lines: [
    ['Roberto', diz('Boa corrida.')],
    ['Roberto', diz('Seu tio também começou ganhando.')],
  ] },
  { id: '1.7', from: 'Graxa', when: c => c.raced, lines: [
    ['Graxa', diz('Ele te escreveu, né? Esse aí eu conheço faz tempo. Deixa quieto.'), 'graxa-preocupado'],
  ], ask: [
    [diz('Conhece de onde?'), diz('De outra vida, garoto. Vai dormir.'), 'graxa-preocupado'],
    [diz('Ele sabe do meu tio?'), diz('Roberto sabe de todo mundo. É assim que ele ganha dinheiro.'), 'graxa-preocupado'],
  ] },
  { id: '2.1', from: 'Radio', n: 1, lines: [
    ['Radio', diz('PAGO')],
    ['Radio', diz('dez mil na mão do Dominguez, nem esfriou o motor')],
    ['Radio', diz('faltam oito, bora bora bora')],
  ], ask: [
    [diz('De onde sai esse dinheiro?'), diz('das apostas ué. relaxa e dirige')],
    [diz('Valeu, Radio.'), diz('que isso. seu tio faria o mesmo por mim')],
  ] },
  { id: '2.2', from: 'Dominguez', n: 1, lines: [
    ['Dominguez', diz('Recebido, senhor Yan. Restam R$ 80.000.')],
    ['Dominguez', diz('O senhor Miguel pagou em notas novas, ainda com a cinta do banco. Que organização, para um racha.')],
  ], ask: [
    [diz('Algum problema?'), diz('Nenhum. Eu só anoto. É um vício.')],
    [diz('Então me dá um recibo.'), diz('O senhor é o primeiro que pede. Gostei.')],
  ] },
  { id: '2.3', from: 'Graxa', n: 1, lines: [
    ['Graxa', diz('Garoto, sai aí fora e olha pro morro.')],
    ['Graxa', diz('Uma letra. Eu juro que não fui eu.')],
  ] },
  { id: '2.4', from: 'Graxa', n: 2, lines: [
    ['Graxa', diz('Fui procurar uma chave 13 e achei o celular velho do Felix no fundo da caixa.')],
    ['Graxa', diz('Tá cheio de mensagem que ele escreveu para você e não mandou.'), 'graxa-preocupado'],
    ['Graxa', diz('Vou te passar uma por vez. Tem coisa que é melhor ler devagar.')],
    [FELIX, diz('Yan, se um dia você correr aqui: freia antes, com o carro reto.'), undefined, 'draft'],
    [FELIX, diz('Quem freia no meio da curva só está pedindo desculpa.'), undefined, 'draft'],
  ], ask: [
    [diz('Por que ele não mandou?'), diz('Porque aí você ia responder. E ele ia ter que contar o resto.'), 'graxa-preocupado'],
    [diz('Manda a próxima.'), diz('Calma. Primeiro usa essa.')],
  ] },
  { id: '2.5', from: GROUP, n: 2, lines: [
    ['Faísca', diz('DOIS CHEFES!!! alguém segura o Yan!!!')],
    ['Navalha', diz('Dois é sorte.')],
    ['Neblina', diz('Você falou isso no primeiro.')],
    ['Navalha', diz('E vou falar no terceiro.')],
  ] },
  { id: '2.6', from: GROUP, n: 3, lines: [
    ['Faísca', diz('GENTE O LETREIRO TÁ ESCRITO "CAR"')],
    ['Faísca', diz('É UM SINAL')],
    ['Navalha', diz('É uma cidade com lâmpada ruim.')],
    ['Radio', diz('três de nove! tô pagando com gosto')],
  ] },
  { id: '2.7', from: 'Neblina', n: 3, lines: [
    ['Neblina', diz('Posso falar uma coisa fora do grupo?')],
    ['Neblina', diz('Quando um chefe perde, ele não fica com raiva. Fica com medo. Reparou?')],
    ['Neblina', diz('Os nove devem a Roberto. Eles não mandam nas ruas. Eles pagam aluguel.')],
  ], ask: [
    [diz('E você, deve?'), diz('Eu fico em terceiro de propósito. Ninguém empresta dinheiro para quem fica em terceiro.')],
    [diz('Radio sabe disso?'), diz('Radio sabe de tudo. Pergunta por que ele nunca comentou.')],
  ] },
  { id: '2.8', from: 'Graxa', n: 3, lines: [
    ['Graxa', diz('Neblina te contou, né? Eu ia contar.'), 'graxa-preocupado'],
  ], ask: [
    [diz('Quando?'), diz('Quando você tivesse três letras acesas para se segurar.'), 'graxa-preocupado'],
    [diz('O que mais você ia contar?'), diz('Uma coisa de cada vez, garoto.')],
  ] },
  { id: '2.9', from: 'Roberto', n: 3, lines: [
    ['Roberto', diz('Três.')],
    ['Roberto', diz('Venha ao Centro Histórico quando quiser. As ruas são minhas, mas você pode usar.')],
  ], ask: [
    [diz('O senhor também manda nos chefes?'), diz('Eu ajudo pessoas. Elas lembram disso.')],
    [diz('Vou pagar tudo.'), diz('Felix disse a mesma frase. Com a mesma pressa.')],
  ] },
  { id: '3.1', from: 'Dominguez', n: 4, lines: [
    ['Dominguez', diz('Recebido, senhor Yan. Restam R$ 70.000.')],
  ], ask: [
    [diz('Eram 60. Eu paguei 10.'), diz('O senhor faz contas melhor que eu. São os juros.')],
    [diz('Que juros?'), diz('Os que passaram a existir hoje de manhã.')],
  ], more: [
    ['Dominguez', diz('Trabalho com isso há dezoito anos. Nunca vi juros começarem porque alguém estava pagando.')],
  ] },
  { id: '3.2', from: GROUP, n: 4, lines: [
    ['Faísca', diz('gente tinha polícia esperando no ponto de ontem. ESPERANDO')],
    ['Navalha', diz('Ponto que só este grupo sabia.')],
    ['Radio', diz('calma pessoal eu não falei com polícia nenhuma'), 'radio-surpreso'],
    ['Navalha', diz('Ninguém disse que foi você.')],
    ['Radio', diz('kkkk então pronto'), 'radio-surpreso'],
  ] },
  { id: '3.3', from: MOURA, n: 4, lines: [
    [MOURA, diz('Yan, da Boxe 9. Delegada Moura.')],
    [MOURA, diz('Ontem eu sabia onde você estaria antes de você chegar. Quer saber por quê?')],
  ], ask: [
    [diz('Quero.'), diz('Porque alguém me ligou. A pergunta certa é quem ganha com isso.')],
    [diz('Não falo com polícia.'), diz('Seu tio também não falava. Isso ajudou ele?')],
  ] },
  { id: '3.4', from: 'Radio', n: 5, lines: [], ask: [
    [diz('Radio, a dívida subiu de novo.'), diz('nossa que coisa. mas ó, continua ganhando que resolve')],
    [diz('Quem avisou a polícia?'), diz('sei lá, o Navalha tá estranho não tá?'), 'radio-surpreso'],
  ], more: [
    ['Radio', diz('yan'), 'radio-arrependido'],
    ['Radio', diz('se você quisesse parar, ninguém ia te julgar tá'), 'radio-arrependido'],
    ['Radio', diz('esquece. dorme bem'), 'radio-arrependido'],
  ] },
  { id: '3.5', from: 'Navalha', n: 5, lines: [
    ['Navalha', diz('Já me disseram que Radio anda falando meu nome.')],
    ['Navalha', diz('Eu não gosto de você, Yan. Se eu quisesse te derrubar, seria na pista.')],
  ], ask: [
    [diz('Acredito.'), diz('Não precisa. Só presta atenção em quem fala demais.')],
    [diz('Prova.'), diz('Me chama para um duelo na rua. É a única prova que eu tenho.')],
  ] },
  { id: '3.6', from: 'Graxa', n: 5, lines: [
    ['Graxa', diz('Achei outra do Felix. Essa é de uma semana antes de ele sumir.')],
    [FELIX, diz('Yan, olha para a saída da curva, nunca para o muro.'), 'felix-preocupado', 'draft'],
    [FELIX, diz('O carro vai para onde você olha. Com dívida é igual.'), 'felix-preocupado', 'draft'],
  ], ask: [
    [diz('Ele olhou para o muro?'), diz('Olhou. E o muro tinha nome.'), 'graxa-preocupado'],
    [diz('Isso ajuda.'), diz('Ajudava ele também. Até esquecer.')],
  ] },
  { id: '3.7', from: 'Dominguez', n: 6, lines: [
    ['Dominguez', diz('Restam R$ 90.000, senhor Yan. O mesmo valor da nossa primeira conversa.')],
    ['Dominguez', diz('Seis vitórias, e o senhor está exatamente onde começou.')],
  ], ask: [
    [diz('Isso é roubo.'), diz('Roubo não tem recibo. Isto aqui tem.')],
    [diz('Você acha certo?'), diz('Não me pagam para achar. Mas o senhor é o primeiro que pergunta.')],
  ] },
  { id: '3.8', from: MOURA, n: 6, lines: [
    [MOURA, diz('Seis chefes. E a dívida continua a mesma, não é?')],
    [MOURA, diz('Eu não quero o seu carro. Quero um papel com a letra de Roberto. Conhece alguém que anota tudo?')],
  ], ask: [
    [diz('Talvez.'), diz('Então pense nele. Ele dorme bem à noite?')],
    [diz('E se eu ajudar?'), diz('A sua multa você paga igual. Mais alguma dúvida?')],
  ] },
  { id: '3.9', from: 'Roberto', n: 6, lines: [
    ['Roberto', diz('Esfriou hoje.')],
    ['Roberto', diz('A porta da Boxe 9 ainda emperra no frio?')],
  ], ask: [
    [diz('Como você sabe disso?'), diz('Levante um pouco antes de puxar. Sempre foi assim.')],
    [diz('Nunca mais fale da garagem.'), diz('Eu falo dela há mais tempo que você.')],
  ] },
  { id: '3.10', from: 'Graxa', n: 6, lines: [
    ['Graxa', diz('Ele perguntou da porta?'), 'graxa-preocupado'],
    ['Graxa', diz('...'), 'graxa-preocupado'],
    ['Graxa', diz('Ganha os três que faltam, garoto. Depois eu te conto tudo. Prometo.'), 'graxa-preocupado'],
  ] },
  { id: '4.1', from: 'Dominguez', n: 7, lines: [
    ['Dominguez', diz('Restam R$ 100.000, senhor Yan. O senhor Roberto gosta de números redondos.')],
    ['Dominguez', diz('Uma curiosidade. Eu busco uma mala no cofre dele e levo ao senhor Miguel.')],
    ['Dominguez', diz('Depois o senhor Miguel paga a sua dívida, e eu levo a mesma mala de volta.')],
  ], ask: [
    [diz('Radio me paga com dinheiro do Roberto?'), diz('Eu falei de uma mala. O senhor é que falou de dinheiro.')],
    [diz('Por que está me contando?'), diz('Dezoito anos carregando a mesma mala, senhor Yan. Ela pesa.'), 'dominguez-arrependido'],
  ] },
  { id: '4.2', from: 'Neblina', n: 7, lines: [
    ['Neblina', diz('Fiz uma coisa feia. Marquei três corridas falsas para hoje à noite.')],
    ['Neblina', diz('Para Navalha eu disse Porto. Para Faísca, Orla. Para Radio, Serra.')],
    ['Neblina', diz('Agora é só ver onde a polícia aparece.')],
  ], ask: [
    [diz('E se aparecer nas três?'), diz('Aí o problema sou eu, e você pode ficar com o meu carro.')],
    [diz('Tomara que não apareça.'), diz('Também quero isso. Mas eu trouxe café.')],
  ] },
  { id: '4.3', from: MOURA, n: 8, lines: [
    [MOURA, diz('Serra, onze da noite. Foi essa a dica que recebi. Só encontrei uma coruja.')],
    [MOURA, diz('Alguém está me testando ou alguém está sendo testado?')],
  ], ask: [
    [diz('A segunda.'), diz('Então já sabe quem é. Vai me contar ou vai resolver sozinho?')],
    [diz('Obrigado, delegada.'), diz('Eu não fiz nada. Ou fiz?'), 'moura-sorriso'],
  ] },
  { id: '4.4', from: 'Radio', n: 8, lines: [], ask: [
    [diz('Serra, Radio. Só você sabia.'), diz('...'), 'radio-surpreso'],
    [diz('Eu sei da mala.'), diz('...'), 'radio-surpreso'],
    [diz('Tenta.'), diz('não dá. desculpa. você corre igual a ele, sabia?'), 'radio-arrependido'],
    [diz('Você era amigo do meu tio.'), diz('era. essa é a pior parte'), 'radio-arrependido'],
  ], more: [
    ['Radio', diz('eu posso explicar'), 'radio-arrependido'],
    ['Radio', diz('eu devo pra ele desde antes de você chegar. muito'), 'radio-arrependido'],
    ['Radio', diz('ele manda eu falo, ele manda eu calo. eu só queria sair disso'), 'radio-arrependido'],
    ['Radio', diz('e tem mais. mas isso eu não consigo escrever'), 'radio-arrependido'],
  ] },
  { id: '4.5', from: 'Graxa', n: 8, lines: [
    ['Graxa', diz('Fiquei sabendo do Radio. Ele almoçava aqui todo sábado, garoto.'), 'graxa-preocupado'],
    ['Graxa', diz('Hoje você leva a última que eu tinha separado. Parece que Felix já sabia.'), 'graxa-preocupado'],
    [FELIX, diz('Yan, cuidado com quem abre a porta fácil demais.'), 'felix-preocupado', 'draft'],
    [FELIX, diz('Às vezes ele só quer que você entre rápido e saia no muro.'), 'felix-preocupado', 'draft'],
  ] },
  { id: '4.6', from: 'Dominguez', n: 9, lines: [
    ['Dominguez', diz('Boa noite, Yan. Hoje não escrevo em nome do senhor Roberto.'), 'dominguez-arrependido'],
    ['Dominguez', diz('Foto: dois irmãos jovens na frente da Boxe 9'), 'dominguez-arrependido', 'foto-irmaos'],
    ['Dominguez', diz('Olhe bem quem está na porta.'), 'dominguez-arrependido'],
  ], ask: [
    [diz('Esse é o meu tio.'), diz('Os dois são.'), 'dominguez-arrependido', 'yan-surpreso'],
    [diz('Quem é o outro?'), diz('Olhe o anel.'), 'dominguez-arrependido', 'yan-surpreso'],
  ], more: [
    ['Dominguez', diz('Roberto é irmão de Felix. A garagem era do pai deles.'), 'dominguez-arrependido'],
    ['Dominguez', diz('A corrida em que Felix perdeu tudo foi armada. Está na minha caderneta, com data e valor.'), 'dominguez-arrependido'],
    ['Dominguez', diz('Passei anos cobrando a dívida dos outros. Esta era minha.'), 'dominguez-arrependido'],
  ] },
  { id: '4.7', from: GROUP, n: 9, lines: [
    [null, diz('Radio saiu do grupo.')],
    ['Navalha', diz('Covarde.')],
    ['Neblina', diz('Estava com medo. Dava para ver.')],
    ['Faísca', diz('e agora???')],
  ] },
  { id: '4.8', from: 'Graxa', n: 9, lines: [
    ['Graxa', diz('Eu devia ter te contado, garoto.'), 'graxa-preocupado'],
    ['Graxa', diz('Felix me fez prometer. Ele tinha vergonha, não medo.'), 'graxa-preocupado'],
  ], ask: [
    [diz('Por que ninguém falou de Roberto?'), diz('Sua mãe foi embora daqui dizendo que só tinha um irmão. Foi no dia em que ele quis vender a garagem com o pai doente.'), 'graxa-preocupado'],
    [diz('Por que Felix sumiu?'), diz('Achou que, sem ele, a conta sumia junto. Não contava que Roberto fosse atrás de você.'), 'graxa-preocupado'],
  ] },
  { id: '4.9', from: 'Roberto', n: 9, lines: [
    ['Roberto', diz('Agora você sabe.')],
    ['Roberto', diz('Última Volta. A dívida inteira contra a Boxe 9.')],
    ['Roberto', diz('Meus três melhores contra você.')],
  ], ask: [
    [diz('Eu vou, tio.'), diz('Não me chame assim.'), 'roberto-raiva'],
    [diz('A garagem nunca foi sua.'), diz('Era do meu pai. Vamos ver de quem é agora.')],
  ] },
  { id: '5.1', from: 'Graxa', n: 9, lines: [
    ['Graxa', diz('Freio, pneu, óleo. Conferi três vezes. Não tem mais nada para apertar.')],
    ['Graxa', diz('A porta emperrou hoje cedo. Levantei um pouco antes de puxar, como o velho fazia. Abriu.')],
  ], ask: [
    [diz('Está com medo?'), diz('Tô. Mas é de não ter mais café quando você voltar.'), 'graxa-preocupado'],
    [diz('Cuida da garagem.'), diz('Cuido faz quarenta anos. Vai lá.')],
  ] },
  { id: '5.2', from: 'Dominguez', n: 9, lines: [
    ['Dominguez', diz('Yan, seguem os termos. A dívida inteira contra a Boxe 9, na Última Volta.')],
    ['Dominguez', diz('O senhor Roberto nunca assina nada. Hoje assinou, com a própria letra. Estava com pressa.')],
  ], ask: [
    [diz('Quem mais viu esse papel?'), diz('Uma senhora de casaco escuro, que não me disse o nome. Eu também não perguntei.')],
    [diz('E se eu perder?'), diz('O papel diz "Última Volta". Não diz qual. Enquanto você não desistir, ela não acabou.')],
  ] },
  { id: '5.3', from: MOURA, n: 9, lines: [
    [MOURA, diz('Tenho a letra de Roberto. Falta ele sair do Centro Histórico, e hoje ele vai sair para ver você perder.')],
    [MOURA, diz('Consegue segurar a atenção dele por quatro voltas?')],
  ], ask: [
    [diz('Consigo.'), diz('Ótimo. Nenhuma viatura vai passar nessa rua hoje. Sabe quantas vezes eu fiz isso?'), 'moura-sorriso'],
    [diz('E se eu ganhar?'), diz('Aí ele vai estar olhando para você, e não para mim. Não é melhor assim?')],
  ] },
  { id: '5.4a', from: 'Serrano', n: 9, lines: [
    ['Serrano', diz('Ele chamou, eu devo. Não é contra você. Mas eu não sei correr devagar.')],
  ] },
  { id: '5.4b', from: 'Vácuo', n: 9, lines: [
    ['Vácuo', diz('Se eu ganhar, ele risca o meu nome. Então vai ser de verdade.')],
  ] },
  { id: '5.4c', from: 'Compasso', n: 9, lines: [
    ['Compasso', diz('Quatro voltas. Vou anotar todas. Quero ver quatro iguais.')],
  ] },
  { id: '5.5', from: GROUP, n: 9, lines: [
    [null, diz('Estivador, Vitrine, Relíquia, Lanterna, Maresia e Martelo entraram no grupo.')],
    ['Estivador', diz('O Porto parou. Tá todo mundo no guindaste para ver.')],
    ['Vitrine', diz('Hoje a foto é sua. Só hoje.')],
    ['Martelo', diz('Desta vez eu não fico em casa.')],
    ['Lanterna', diz('Vou estar lá. Não procurem.')],
    ['Maresia', diz('Respira na primeira curva. O resto vem.')],
    ['Relíquia', diz('Vi três gerações largarem dessa esquina. Capricha, menino.')],
    ['Navalha', diz('Não perde. Ia ficar chato.')],
    ['Faísca', diz('TÔ CHORANDO E NEM COMEÇOU')],
  ] },
  { id: '5.6', from: 'Graxa', n: 9, lines: [
    ['Graxa', diz('Eu disse que não tinha mais nenhuma. Menti. Felix escreveu no título: "para o dia da corrida".')],
    [FELIX, diz('Yan, na última volta não inventa nada.'), undefined, 'draft'],
    [FELIX, diz('Faz a mesma linha de sempre. Só que com calma.'), undefined, 'draft'],
  ] },
  { id: '5.7', from: 'Roberto', n: 9, lines: [
    ['Roberto', diz('Meu pai largava desta mesma esquina. Eu também.')],
    ['Roberto', diz('Fui eu que apaguei o letreiro. Não queria que Felix achasse o caminho de volta.')],
  ], ask: [
    [diz('Ele vai achar.'), diz('Primeiro você precisa ganhar.')],
    [diz('Você corria?'), diz('Eu era mais rápido que ele. Ninguém nunca escreveu isso em lugar nenhum.')],
  ] },
  { id: '5.8a', from: 'Roberto', n: 9, skip: true, when: c => !c.done.final && c.lost >= 1, lines: [
    ['Roberto', diz('De novo, se quiser. Eu tenho tempo.')],
  ] },
  { id: '5.8b', from: 'Dominguez', n: 9, skip: true, when: c => !c.done.final && c.lost >= 2, lines: [
    ['Dominguez', diz('Conferi o papel outra vez. Continua sem dizer qual volta é a última.')],
  ] },
  { id: '5.8c', from: 'Graxa', n: 9, skip: true, when: c => !c.done.final && c.lost >= 3, lines: [
    ['Graxa', diz('O carro voltou inteiro e você também. Amanhã a gente larga de novo.')],
  ] },
  { id: '6.1', from: GROUP, n: 9, when: c => c.done.final, lines: [
    ['Faísca', diz('O Y ACENDEU')],
    ['Faísca', diz('TÁ TUDO ACESO TÁ TUDO ACESO')],
    ['Neblina', diz('Ele freou igual a Felix.')],
    ['Navalha', diz('Agora sim. Igual.')],
    ['Compasso', diz('Quatro voltas. Quatro iguais. Anotado.')],
  ] },
  { id: '6.2', from: 'Roberto', n: 9, when: c => c.done.final, lines: [
    ['Roberto', diz('Está pago.')],
    ['Roberto', diz('Eu tive a cidade inteira. Só queria uma porta que emperra.')],
  ], ask: [
    [diz('Era só pedir, tio.'), diz('Eu pedi. Ao meu pai. Uma vez. Pode me chamar assim hoje.'), undefined, 'yan-feliz'],
    [diz('Agora ela é minha.'), diz('É. Passe óleo antes do inverno.')],
  ] },
  { id: '6.3', from: MOURA, n: 9, when: c => c.done.final, lines: [
    [MOURA, diz('Roberto está comigo. O contrato tem a letra dele, a caderneta tem o resto. Ele não reclamou.'), 'moura-sorriso'],
    [MOURA, diz('Pediu só para passar devagar na frente da Boxe 9. Eu passei. Fiz mal?'), 'moura-sorriso'],
  ], ask: [
    [diz('Não. Obrigado.'), diz('Não me agradeça correndo. Você sabe que eu continuo multando, não sabe?'), 'moura-sorriso', 'yan-feliz'],
    [diz('E agora, a senhora vai parar?'), diz('De seguir você? Por que eu faria isso?'), 'moura-sorriso'],
  ] },
  { id: '6.4', from: 'Dominguez', n: 9, when: c => c.done.final, lines: [
    ['Dominguez', diz('Entreguei a caderneta e contei tudo à delegada. Dezoito anos, em ordem alfabética.')],
    ['Dominguez', diz('Estou procurando trabalho honesto. A Boxe 9 aceita alguém que anota tudo?')],
  ], ask: [
    [diz('Você sabe trocar óleo?'), diz('Não. Mas saberei dizer exatamente quando foi trocado.')],
    [diz('O café daqui é bom.'), diz('Eu sei. Eu disse que sentiria falta.'), undefined, 'yan-feliz'],
  ] },
  { id: '6.5', from: 'Radio', n: 9, when: c => c.done.final, lines: [
    ['Radio', diz('não precisa responder'), 'radio-arrependido'],
    ['Radio', diz('na corrida do Felix fui eu que apaguei a luz da última curva. Roberto pediu e eu apaguei'), 'radio-arrependido'],
    ['Radio', diz('foram três segundos. eu conto eles toda noite'), 'radio-arrependido'],
    ['Radio', diz('tô na porta da delegacia. dessa vez eu vou falar'), 'radio-arrependido'],
  ], ask: [
    [diz('Conta tudo.'), diz('tudo. até o que ninguém perguntou'), 'radio-arrependido'],
    [diz('Não me escreve mais.'), diz('justo. boa linha hoje, yan'), 'radio-arrependido'],
  ] },
  { id: '6.6', from: GROUP, n: 9, when: c => c.done.final, lines: [
    ['Estivador', diz('O caminhão é meu. MEU. Li o papel quatro vezes.')],
    ['Vitrine', diz('O carro das fotos também. Eu sempre disse que combinava.')],
    ['Vácuo', diz('Faltavam nove corridas para eu poder largar. Agora falta nenhuma. E quer saber? Eu quero correr.')],
    ['Relíquia', diz('Antes a gente corria para pagar. Agora vai correr para ganhar.')],
    ['Martelo', diz('Resumindo: revanche.')],
    ['Faísca', diz('COMO RADIO SAIU EU MARCO AS CORRIDAS AGORA. já marquei dez')],
  ] },
  { id: '6.7', from: UNKNOWN, n: 9, when: c => c.done.final, then: FELIX, lines: [
    [UNKNOWN, diz('Yan?')],
    [UNKNOWN, diz('Ontem de noite, na estrada, vi uma luz no morro. Contei as letras duas vezes.')],
    [UNKNOWN, diz('Graxa me mandou o vídeo. Na terceira volta você abriu demais na saída.')],
    [FELIX, diz('Fora isso, foi a linha mais bonita que eu já vi. Esta eu enviei.'), 'felix-emocionado'],
  ], ask: [
    [diz('Volta para casa.'), diz('Já tô voltando. Tenho muita coisa para te contar olhando no olho.'), 'felix-emocionado', 'yan-feliz'],
    [diz('A porta tá emperrando.'), diz('Levanta um pouco antes de puxar. Tô chegando.'), 'felix-emocionado', 'yan-feliz'],
  ] },
  { id: '6.8', from: FELIX, n: 9, when: c => c.crowns >= 10, lines: [
    [FELIX, diz('Todos eles de novo, e mais fortes. Eu nunca consegui isso.'), 'felix-emocionado'],
    [FELIX, diz('Tem uma lata dourada na prateleira de cima, atrás do óleo velho. Seu avô guardou para uma lenda.'), 'felix-emocionado'],
    [FELIX, diz('Eu achei que era para mim. Depois achei que era para Roberto. Era para você.'), 'felix-emocionado'],
  ], ask: [
    [diz('Vem pintar comigo.'), diz('Já tô com o pincel na mão. Graxa tá reclamando da cor.'), 'felix-emocionado', 'yan-feliz'],
    [diz('E Roberto?'), diz('Fui visitar. Ele perguntou da porta.'), 'felix-emocionado', 'yan-feliz'],
  ] },
];

// A conversa de cada chefe, na ordem em que o jogador os vence. id = o circuito
export const TALKS = [
  { id: 'porto', from: 'Estivador', lines: [
    ['Estivador', diz('Corrida limpa. Respeito.')],
    ['Estivador', diz('Só não espalha muito. Quando eu perco, tem gente que faz conta.')],
  ], ask: [
    [diz('Que gente?'), diz('A que é dona do meu caminhão enquanto eu não termino de pagar.')],
    [diz('Quer revanche?'), diz('Quero. Mas primeiro eu preciso trabalhar dobrado.')],
  ] },
  { id: 'c122', from: 'Vitrine', lines: [
    ['Vitrine', diz('Tá, você me ultrapassou com testemunha. Odeio.')],
    ['Vitrine', diz('Quer um segredo? Sabe o carro das minhas fotos? No papel ele não é meu.')],
  ], ask: [
    [diz('É de quem?'), diz('De alguém que prefere não aparecer na foto.')],
    [diz('Continua bonito.'), diz('Eu sei. Por isso ainda não devolvi.')],
  ] },
  { id: 'historico', from: 'Relíquia', lines: [
    ['Relíquia', diz('Você freia igual aos dois.')],
    ['Relíquia', diz('Fazia anos que eu não via isso nestas pedras.')],
  ], ask: [
    [diz('Que dois?'), diz('Eu disse dois? É a idade. Cuidado com a pedra molhada.')],
    [diz('Conheceu o meu tio?'), diz('Vi aprender a dirigir nesta rua. Na contramão, no carro do pai.')],
  ] },
  { id: 'chinatown', from: 'Lanterna', lines: [
    ['Lanterna', diz('Eu vejo quem passa por aqui. Quase ninguém me vê.')],
    ['Lanterna', diz('Vi Felix na noite em que sumiu. A pé, com uma mala só.')],
  ], ask: [
    [diz('Alguém ia atrás dele?'), diz('Ninguém. Ele parou na esquina e olhou para trás três vezes.')],
    [diz('Por que não contou antes?'), diz('Você nunca tinha me alcançado antes.')],
  ] },
  { id: 'orla', from: 'Maresia', lines: [
    ['Maresia', diz('Gostei. Você não teve pressa na curva longa.')],
    ['Maresia', diz('Felix vinha aqui ver o mar quando a conta não fechava. No fim, vinha todo dia.')],
  ], ask: [
    [diz('Ele falava da dívida?'), diz('Falava de você. A dívida eu vi no rosto dele.')],
    [diz('Você também deve?'), diz('Todo mundo deve alguma coisa. Eu só aprendi a respirar.')],
  ] },
  { id: 'industrial', from: 'Martelo', lines: [
    ['Martelo', diz('Tá. Freou depois de mim. Acontece uma vez.')],
    ['Martelo', diz('Na última corrida do seu tio, me pagaram para eu não largar. Fiquei em casa.')],
  ], ask: [
    [diz('Quem pagou?'), diz('Veio num envelope. Eu não perguntei. Devia ter perguntado.')],
    [diz('E você aceitou?'), diz('Aceitei. Pode ficar com raiva, eu também fiquei.')],
  ] },
  { id: 'serra', from: 'Serrano', lines: [
    ['Serrano', diz('Daqui de cima dá para ver a cidade inteira.')],
    ['Serrano', diz('O letreiro não queimou. Alguém subiu e desligou.')],
  ], ask: [
    [diz('Você viu quem?'), diz('Vi um farol subindo e o mesmo farol descendo. Carro caro, sem pressa.')],
    [diz('Por que me contar?'), diz('Você subiu correndo e desceu inteiro. Merece saber.')],
  ] },
  { id: 'via', from: 'Vácuo', lines: [
    ['Vácuo', diz('Eu corro para um homem que não sabe dirigir. Ou diz que não sabe.')],
    ['Vácuo', diz('Ele assiste a todas as minhas corridas. Hoje perguntou só de você.')],
  ], ask: [
    [diz('Perguntou o quê?'), diz('Se você tira o pé antes da curva. Falei que tira na hora certa.')],
    [diz('Larga ele.'), diz('Ainda faltam nove corridas para eu poder largar.')],
  ] },
  { id: 'anel', from: 'Compasso', lines: [
    ['Compasso', diz('Eu anoto o tempo de toda corrida que vejo. Anotei a última de Felix.')],
    ['Compasso', diz('Quatro voltas iguais. Na quinta, três segundos a mais. Felix não errava três segundos.')],
  ], ask: [
    [diz('O que aconteceu?'), diz('Eu anoto tempos, não motivos. Mas esse número me incomoda até hoje.')],
    [diz('Me manda essa folha?'), diz('Mando. Números não devem ficar com uma pessoa só.')],
  ] },
];
const ALL = [...CHATS, ...TALKS], ids = new Map(ALL.map(c => [c.id, c]));

export const thread = (chat, read) => read && chat.then || chat.from; // em que conversa ela aparece
// Tudo o que uma conversa mostra: as mensagens e, se Yan já respondeu, a escolha, o que voltou e o resto
export const script = (chat, pick) => [...chat.lines, ...(chat.ask && pick !== null ? [[ME, chat.ask[pick][0], chat.ask[pick][3]], [chat.then ?? chat.from, ...chat.ask[pick].slice(1, 3)], ...(chat.more ?? [])] : [])];

// raw = o que estava salvo: [id, escolha] de cada conversa já lida, na ordem em que foi lida. Quem jogou só o capítulo 1 tem apenas as escolhas, na ordem dele
// Uma mensagem nova só chega depois de lida a anterior: nunca acumula
export function createStory(raw, save) {
  const read = new Map();
  for (const [i, p] of (Array.isArray(raw) ? raw : []).entries()) { const old = !Array.isArray(p), chat = old ? i < 7 && CHATS[i] : ids.get(p[0]), k = old ? p : p[1]; if (chat && !read.has(chat.id)) read.set(chat.id, Number.isInteger(k) && k >= 0 && k < (chat.ask?.length ?? 1) ? k : 0); }
  const opened = () => [...read].map(([id, pick]) => [ids.get(id), pick]);
  return {
    get read() { return read.size; },
    // c = { street, raced, done: medalhas, crowns, lost: vezes que perdeu a final }
    next(c) {
      if (!c.street) return null; const told = TALKS.filter(t => read.has(t.id)).length;
      for (const chat of CHATS) {
        if (read.has(chat.id)) continue;
        if ((chat.n ?? 0) > told) return TALKS.find(t => c.done[t.id + '-chefe'] && !read.has(t.id)) ?? null; // primeiro o chefe conta a sua parte, depois vem a cena
        if (!chat.when || chat.when(c)) return chat; if (!chat.skip) return null;
      }
      return null;
    },
    finish(chat, pick = 0) { if (read.has(chat.id)) return; read.set(chat.id, pick); save([...read]); },
    // Quem já escreveu, do mais recente ao mais antigo. coming = a conversa que acabou de chegar e ainda não foi lida
    threads(coming) { return [...new Set([...opened().map(([c]) => thread(c, true)), ...(coming ? [thread(coming)] : [])].reverse())]; },
    past: name => opened().filter(([chat]) => thread(chat, true) === name),
  };
}
