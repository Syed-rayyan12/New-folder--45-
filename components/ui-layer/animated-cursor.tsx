'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useCursorSurface } from './use-cursor-surface'

export type CursorMotion = 'orbit' | 'pulse' | 'halo' | 'tracker' | 'prism' | 'spark' | 'comet' | 'target' | 'ribbon' | 'constellation'

type Point = { x: number; y: number; time: number }
const green = '#67f163'
const pale = '#c6ffad'
const tau = Math.PI * 2
const trailLife = 460
const pulseLife = 420

function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number, alpha: number, dotted = false) {
  context.globalAlpha = alpha
  context.beginPath()
  context.arc(x, y, radius, 0, tau)
  if (dotted) context.fill()
  else context.stroke()
}

function diamond(context: CanvasRenderingContext2D, x: number, y: number, radius: number, angle: number) {
  context.beginPath()
  for (let side = 0; side < 4; side++) {
    const theta = angle + side * Math.PI / 2
    const px = x + radius * Math.cos(theta)
    const py = y + radius * Math.sin(theta)
    if (!side) context.moveTo(px, py)
    else context.lineTo(px, py)
  }
  context.closePath()
  context.stroke()
}

export function paintCursor(
  context: CanvasRenderingContext2D, motion: CursorMotion, cursor: Point,
  trail: Point[], click: Point | null, now: number,
) {
  const { x, y } = cursor
  const age = Math.max(0, Math.min(1, (now - cursor.time) / trailLife))
  const phase = cursor.time * .009 + age * 2.3
  context.save()
  context.lineWidth = 1.35
  context.lineCap = context.lineJoin = 'round'
  context.strokeStyle = green
  context.fillStyle = pale

  switch (motion) {
    case 'orbit':
      circle(context, x, y, 12, .48)
      for (let i = 0; i < 3; i++) {
        const angle = phase + i * tau / 3
        circle(context, x + Math.cos(angle) * 14, y + Math.sin(angle) * 14, 1.75, .9, true)
      }
      break
    case 'pulse':
      circle(context, x, y, 8, .82)
      for (const echo of trail.filter((_, index) => index % 7 === 0)) {
        const progress = (now - echo.time) / trailLife
        circle(context, echo.x, echo.y, 8 + progress * 19, (1 - progress) * .52)
      }
      break
    case 'halo':
      for (const echo of trail.filter((_, index) => index % 4 === 0)) {
        const progress = (now - echo.time) / trailLife
        context.lineWidth = 3 * (1 - progress) + 1
        circle(context, echo.x, echo.y, 7 + progress * 15, (1 - progress) * .32)
      }
      circle(context, x, y, 10, .92)
      break
    case 'tracker': {
      const previous = trail[0] ?? cursor
      context.globalAlpha = .84
      context.setLineDash([3, 3])
      context.beginPath()
      context.moveTo(x - 27, y)
      context.lineTo(x + 27, y)
      context.moveTo(x, y - 27)
      context.lineTo(x, y + 27)
      context.moveTo(previous.x, previous.y)
      context.lineTo(x, y)
      context.stroke()
      context.setLineDash([])
      circle(context, x, y, 5, .9)
      break
    }
    case 'prism':
      for (const echo of trail.filter((_, index) => index % 5 === 0)) {
        const progress = (now - echo.time) / trailLife
        context.globalAlpha = (1 - progress) * .5
        diamond(context, echo.x, echo.y, 5 + progress * 8, phase - progress)
      }
      context.globalAlpha = .95
      diamond(context, x, y, 12, phase)
      break
    case 'spark':
      for (const [index, echo] of trail.entries()) {
        const progress = (now - echo.time) / trailLife
        const angle = index * 2.4 + echo.time * .011
        const radius = 4 + progress * 29
        circle(context, echo.x + Math.cos(angle) * radius, echo.y + Math.sin(angle) * radius, 2.2 - progress, (1 - progress) * .9, true)
      }
      break
    case 'comet':
      context.shadowColor = green
      context.shadowBlur = 10
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i]
        const strength = 1 - (now - b.time) / trailLife
        context.globalAlpha = strength * .9
        context.lineWidth = 1 + strength * 4
        context.beginPath()
        context.moveTo(a.x, a.y)
        context.lineTo(b.x, b.y)
        context.stroke()
      }
      circle(context, x, y, 3.5, .93, true)
      break
    case 'target': {
      const radius = 11 + 8 * (1 - age)
      context.globalAlpha = .87
      context.beginPath()
      for (const px of [-1, 1]) for (const py of [-1, 1]) {
        const ax = x + px * radius, ay = y + py * radius
        context.moveTo(ax - px * 6, ay)
        context.lineTo(ax, ay)
        context.lineTo(ax, ay - py * 6)
      }
      context.stroke()
      break
    }
    case 'ribbon':
      for (const direction of [-1, 1]) {
        context.strokeStyle = direction === 1 ? green : pale
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i]
          const strength = 1 - (now - b.time) / trailLife
          const wave = (point: Point) => Math.sin((now - point.time) * .025) * direction * 8
          context.globalAlpha = strength * .76
          context.lineWidth = 1 + strength * 1.6
          context.beginPath()
          context.moveTo(a.x, a.y + wave(a))
          context.lineTo(b.x, b.y + wave(b))
          context.stroke()
        }
      }
      break
    case 'constellation': {
      let previous = cursor
      for (let i = trail.length - 1; i >= 0; i -= 4) {
        const star = trail[i]
        const progress = (now - star.time) / trailLife
        const strength = 1 - progress
        const offset = Math.sin(star.time * .04) * (5 + progress * 13)
        const sx = star.x + offset, sy = star.y - offset
        context.globalAlpha = strength * .55
        context.beginPath()
        context.moveTo(previous.x, previous.y)
        context.lineTo(sx, sy)
        context.stroke()
        circle(context, sx, sy, 1 + strength * 1.8, strength * .95, true)
        previous = { x: sx, y: sy, time: star.time }
      }
      break
    }
  }

  if (click) {
    const progress = (now - click.time) / pulseLife
    context.strokeStyle = pale
    context.lineWidth = 1.2
    circle(context, click.x, click.y, 6 + progress * 25, (1 - progress) * .8)
  }
  circle(context, x, y, 1.75, .9, true)
  context.restore()
}

export function AnimatedCursor({ motion }: { motion: CursorMotion }) {
  const surface = useCursorSurface()
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (!element || !context) return

    let frame = 0
    let cursor: Point | null = null
    let trail: Point[] = []
    let click: Point | null = null
    let width = 0
    let height = 0
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw) }
    function draw(now: number) {
      frame = 0
      context!.clearRect(0, 0, width, height)
      if (!cursor) return
      trail = trail.filter(point => now - point.time < trailLife)
      if (click && now - click.time >= pulseLife) click = null
      paintCursor(context!, motion, cursor, trail, click, now)
      if (trail.length || click) wake()
    }
    function resize() {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5)
      width = window.innerWidth
      height = window.innerHeight
      element!.width = Math.round(width * scale)
      element!.height = Math.round(height * scale)
      context!.setTransform(scale, 0, 0, scale, 0, 0)
      wake()
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const next = { x: event.clientX, y: event.clientY, time: performance.now() }
      const last = trail.at(-1)
      if (!last || Math.hypot(next.x - last.x, next.y - last.y) >= 5) {
        trail.push(next)
        if (trail.length > 28) trail.shift()
      }
      cursor = next
      wake()
    }
    const press = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      move(event)
      click = cursor
    }
    const clear = () => {
      cursor = null
      trail = []
      click = null
      wake()
    }
    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', move, { passive: true, capture: true })
    window.addEventListener('pointerdown', press, { passive: true, capture: true })
    window.addEventListener('blur', clear)
    document.documentElement.addEventListener('pointerleave', clear)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('blur', clear)
      document.documentElement.removeEventListener('pointerleave', clear)
    }
  }, [motion, surface])

  return surface && createPortal(
    <canvas ref={canvas} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[101] h-full w-full" />,
    surface,
  )
}
