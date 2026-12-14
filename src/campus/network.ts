/** A tiny neural network: two inputs, one hidden layer of tanh units, one output. */
export interface Sample { x: number; y: number; label: 0 | 1 }

export function createNetwork(hidden: number, random: () => number = Math.random) {
  const w = Array.from({ length: hidden }, () => [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1])
  const out = Array.from({ length: hidden + 1 }, () => random() * 2 - 1)

  const run = (x: number, y: number) => {
    const h = w.map(([a, b, c]) => Math.tanh(a * x + b * y + c))
    const sum = h.reduce((s, v, i) => s + v * out[i], out[hidden])
    return { h, p: 1 / (1 + Math.exp(-sum)) }
  }

  return {
    predict: (x: number, y: number) => run(x, y).p,
    /** One pass of gradient descent over the samples. Returns the mean loss. */
    train(samples: Sample[], rate: number) {
      let loss = 0
      for (const s of samples) {
        const { h, p } = run(s.x, s.y)
        loss -= Math.log(Math.max(1e-7, s.label ? p : 1 - p))
        const error = p - s.label
        h.forEach((v, i) => {
          const back = error * out[i] * (1 - v * v)
          out[i] -= rate * error * v
          w[i][0] -= rate * back * s.x
          w[i][1] -= rate * back * s.y
          w[i][2] -= rate * back
        })
        out[hidden] -= rate * error
      }
      return loss / samples.length
    },
  }
}

/** Two groups that no straight line can separate: a disc inside a ring, within a radius of 2. */
export function ringSamples(n: number, random: () => number = Math.random): Sample[] {
  return Array.from({ length: n }, (_, i) => {
    const inner = i % 2 === 0
    const r = inner ? random() * 0.76 : 1.24 + random() * 0.66
    const a = random() * Math.PI * 2
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, label: inner ? 1 : 0 }
  })
}
