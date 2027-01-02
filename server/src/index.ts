import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createApp } from './app.js'
import { env } from './env.js'
import { ensurePlayReviewerSeed } from './playReviewerSeed.js'

const app = createApp()
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist')

app.use(express.static(dist))
app.get(/^(?!\/api\/).*/, (_req, res, next) => {
  res.sendFile(path.join(dist, 'index.html'), (error) => {
    if (error) next()
  })
})

async function start() {
  try {
    await ensurePlayReviewerSeed()
  } catch {
    console.error('Play reviewer seed: failed')
  }
  app.listen(env.port, env.host, () => {
    console.log(`Big Shift Energy API listening on http://${env.host}:${env.port}`)
  })
}

void start()
