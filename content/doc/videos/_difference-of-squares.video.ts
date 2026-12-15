import { video } from '@learning/video'

export default video('Factoriser une différence de carrés', (v) => {
  v.say`${v.write('x^2 - 9')} Factorisons x carré moins neuf.`
  v.say`On reconnaît deux carrés : ${v.highlight('x^2')} x carré, et ${v.highlight('9')} neuf, qui est trois au carré.`
  v.play(v.transform('x^2 - 3^2'))
  v.say`${v.note('a^2 - b^2 = (a - b)(a + b)')} Or, a carré moins b carré, c'est a moins b, fois a plus b.`
  v.say`Ici, a vaut x, et b vaut trois.`
  v.play(v.transform('(x - 3)(x + 3)'))
  v.play(v.box())
  v.say`Voilà la forme factorisée : x moins trois, fois x plus trois.`
})
