import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

const STEP_COUNT = 10
const GALAXY_FIELD_RADIUS = 64
const GALAXY_FIELD_ASPECT = 0.72
const BOUNDARY_POINTS = Array.from({ length: 129 }, (_, index) => {
  const angle = index * Math.PI * 2 / 128
  return [Math.cos(angle), Math.sin(angle), 0]
})
const STEP_SCALES = Array.from({ length: STEP_COUNT }, (_, index) => 0.2 + index * (0.8 / (STEP_COUNT - 1)))
const MISSIONS = [
  ['expand', '우주는 팽창한다!'],
  ['change', '무엇이 변하고 무엇이 변하지 않을까?'],
  ['center', '우주의 중심을 찾아라'],
]

function seededRandom(seed) {
  let value = seed >>> 0
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296 }
}

function createGalaxies() {
  const random = seededRandom(260214)
  return Array.from({ length: 54 }, (_, index) => {
    const angle = random() * Math.PI * 2
    const radius = 8 + Math.sqrt(random()) * (GALAXY_FIELD_RADIUS - 8)
    return {
      id: `g${index}`,
      name: `은하 ${String(index + 1).padStart(2, '0')}`,
      base: [Math.cos(angle) * radius, Math.sin(angle) * radius * GALAXY_FIELD_ASPECT, (random() - 0.5) * 2],
      kind: index % 6 === 0 ? 'elliptical' : index % 9 === 0 ? 'irregular' : 'spiral',
      angle: random() * Math.PI,
    }
  })
}

const GALAXIES = createGalaxies()

function GalaxyShape({ galaxy }) {
  const stars = useMemo(() => {
    const random = seededRandom(Number(galaxy.id.slice(1)) * 817 + 19)
    return new Float32Array(Array.from({ length: 18 }, () => (random() - 0.5) * 1.55))
  }, [galaxy.id])
  const starField = <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry><pointsMaterial color="#eefbff" size={0.09} sizeAttenuation transparent opacity={0.95} depthWrite={false} /></points>

  if (galaxy.kind === 'elliptical') return <group rotation={[0, 0, galaxy.angle]}>
    <mesh scale={[1.05, 0.58, 1]}><circleGeometry args={[1, 24]} /><meshBasicMaterial color="#e9d8af" transparent opacity={0.3} depthWrite={false} /></mesh>
    <mesh scale={[0.56, 0.3, 1]} position={[0, 0, 0.01]}><circleGeometry args={[1, 20]} /><meshBasicMaterial color="#fff1ca" transparent opacity={0.75} depthWrite={false} /></mesh>
    {starField}
  </group>

  if (galaxy.kind === 'irregular') return <group rotation={[0, 0, galaxy.angle]}>
    {[[-0.35, 0.12, 0.55], [0.2, -0.08, 0.72], [0.46, 0.25, 0.38]].map(([x, y, scale], index) => <mesh key={index} position={[x, y, 0]} scale={[scale * 1.3, scale, 0.8]}><circleGeometry args={[1, 18]} /><meshBasicMaterial color={index === 1 ? '#8bdaf0' : '#b9bfff'} transparent opacity={0.28} depthWrite={false} /></mesh>)}
    {starField}
  </group>

  return <group rotation={[0, 0, galaxy.angle]}>
    <mesh scale={[1.1, 0.43, 1]}><circleGeometry args={[1, 28]} /><meshBasicMaterial color="#71cfe9" transparent opacity={0.16} depthWrite={false} /></mesh>
    <mesh scale={[0.32, 0.25, 1]} position={[0, 0, 0.03]}><circleGeometry args={[1, 20]} /><meshBasicMaterial color="#fff0bc" transparent opacity={0.86} depthWrite={false} /></mesh>
    <mesh scale={[0.92, 0.34, 1]} rotation={[0, 0, 0.18]} position={[0, 0, 0.02]}><ringGeometry args={[0.6, 0.67, 40]} /><meshBasicMaterial color="#9be8ff" transparent opacity={0.48} depthWrite={false} /></mesh>
    <mesh scale={[0.72, 0.27, 1]} rotation={[0, 0, -0.26]} position={[0, 0, 0.025]}><ringGeometry args={[0.52, 0.61, 36]} /><meshBasicMaterial color="#b4c8ff" transparent opacity={0.38} depthWrite={false} /></mesh>
    {starField}
  </group>
}

function Galaxy({ galaxy, position, mark, onSelect, selectable }) {
  const group = useRef()
  useFrame(() => {
    if (!group.current) return
    group.current.position.lerp(new THREE.Vector3(...position), 0.09)
  })
  return <group ref={group}>
    <group scale={0.82}>
      <GalaxyShape galaxy={galaxy} />
      {selectable && <mesh position={[0, 0, 0.12]} onClick={(event) => { event.stopPropagation(); onSelect(galaxy) }}>
        <circleGeometry args={[2.7, 24]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>}
      {mark && <>
        <mesh position={[0, 0, 0.1]}><ringGeometry args={[1.35, 1.5, 40]} /><meshBasicMaterial color={mark === '중심' ? '#ffd978' : '#7be4ff'} transparent opacity={0.95} depthWrite={false} /></mesh>
        <Html position={[0, 1.8, 0.2]} center><span className={`exp-galaxy-mark ${mark === '중심' ? 'center' : ''}`}>{mark}</span></Html>
      </>}
    </group>
  </group>
}

function chooseDirectionalNeighbors(center) {
  const candidates = GALAXIES.filter((galaxy) => galaxy.id !== center.id).map((galaxy) => {
    const dx = galaxy.base[0] - center.base[0]
    const dy = galaxy.base[1] - center.base[1]
    return { galaxy, angle: (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2), distance: Math.hypot(dx, dy) }
  })
  const chosen = []
  for (let index = 0; index < 5; index += 1) {
    const target = index * Math.PI * 2 / 5
    const available = candidates.filter(({ galaxy }) => !chosen.includes(galaxy))
    available.sort((a, b) => {
      const angleGap = (value) => Math.abs(Math.atan2(Math.sin(value - target), Math.cos(value - target)))
      return angleGap(a.angle) * 18 + a.distance * 0.015 - (angleGap(b.angle) * 18 + b.distance * 0.015)
    })
    chosen.push(available[0].galaxy)
  }
  return chosen
}

function UniverseScene({ mode, scale, step, centerId, neighborIds, onGalaxySelect }) {
  const center = GALAXIES.find((galaxy) => galaxy.id === centerId)
  const origin = mode === 'center' && center ? center.base : [0, 0, 0]
  const positions = new Map(GALAXIES.map((galaxy) => [galaxy.id, [
    (galaxy.base[0] - origin[0]) * scale,
    (galaxy.base[1] - origin[1]) * scale,
    galaxy.base[2],
  ]]))
  const selected = new Set(neighborIds)
  const boundaryRadius = GALAXY_FIELD_RADIUS * scale + 2

  return <>
    <color attach="background" args={['#02040a']} />
    <fog attach="fog" args={['#02040a', 70, 125]} />
    {mode === 'expand' && step < 3 && <group position={[0, 0, -1.5]} scale={[boundaryRadius, boundaryRadius * GALAXY_FIELD_ASPECT, 1]}>
      <mesh><circleGeometry args={[1, 128]} /><meshBasicMaterial color="#071528" transparent opacity={0.17} depthWrite={false} /></mesh>
      <Line points={BOUNDARY_POINTS} color="#7be4ff" lineWidth={1.5} transparent opacity={0.85} />
    </group>}
    {GALAXIES.map((galaxy) => <Galaxy
      key={galaxy.id}
      galaxy={galaxy}
      position={positions.get(galaxy.id)}
      selectable={mode === 'center'}
      onSelect={onGalaxySelect}
      mark={galaxy.id === centerId ? '중심' : selected.has(galaxy.id) ? String(neighborIds.indexOf(galaxy.id) + 1) : null}
    />)}
    {mode === 'center' && center && neighborIds.map((id) => <Line key={id} points={[[0, 0, 0.5], positions.get(id)]} color="#7be4ff" lineWidth={1} transparent opacity={0.5} dashed dashSize={0.45} gapSize={0.3} />)}
  </>
}

function StepActivity({ step, onNext, onReset }) {
  const isLast = step === STEP_COUNT - 1
  return <>
    <section className="exp-action-box action-pulse">
      <strong>{isLast ? '현재의 우주에 도착했어요.' : step === 0 ? '빅뱅 직후부터 시간을 흘려보세요.' : '시간을 한 단계 더 흘려보세요.'}</strong>
      <span>{step + 1} / {STEP_COUNT}</span>
    </section>
    <div className="exp-step-track" aria-label={`우주 팽창 ${step + 1}단계`}>
      {STEP_SCALES.map((_, index) => <i key={index} className={index <= step ? 'filled' : ''} />)}
    </div>
    <div className="exp-playback compact">
      {!isLast && <button className="primary action-pulse" onClick={onNext}>시간 흐르기 →</button>}
      {isLast && <button className="action-pulse" onClick={onReset}>↺ 처음부터 보기</button>}
    </div>
  </>
}

function SimplePlayback({ playing, finished, onPlay, onReset }) {
  return <div className="exp-playback compact">
    <button className={!playing && !finished ? 'primary action-pulse' : 'primary'} onClick={onPlay} disabled={playing || finished}>▶ 팽창 시작</button>
    <button className={finished ? 'action-pulse' : ''} onClick={onReset}>↺ 처음으로</button>
  </div>
}

export default function ExpandingUniversePage() {
  const [mode, setMode] = useState('expand')
  const [step, setStep] = useState(0)
  const [scale, setScale] = useState(STEP_SCALES[0])
  const [playing, setPlaying] = useState(false)
  const [centerId, setCenterId] = useState(null)
  const [neighborIds, setNeighborIds] = useState([])
  const [usedCenters, setUsedCenters] = useState(new Set())
  const [centerRuns, setCenterRuns] = useState(0)

  useEffect(() => {
    if (!playing) return undefined
    let frame
    let previous = performance.now()
    const tick = (now) => {
      const delta = Math.min(0.05, (now - previous) / 1000)
      previous = now
      setScale((value) => {
        const next = Math.min(1, value + delta * 0.18)
        if (next >= 1) {
          setPlaying(false)
          if (mode === 'center') setCenterRuns((count) => count + 1)
        }
        return next
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, mode])

  const resetPage = (nextMode = mode) => {
    setMode(nextMode)
    setPlaying(false)
    setStep(0)
    setScale(nextMode === 'expand' ? STEP_SCALES[0] : 0.58)
    setCenterId(null)
    setNeighborIds([])
    setUsedCenters(new Set())
    setCenterRuns(0)
  }

  const selectCenter = (galaxy) => {
    if (mode !== 'center' || playing || (centerRuns > 0 && usedCenters.has(galaxy.id))) return
    const neighbors = chooseDirectionalNeighbors(galaxy)
    setCenterId(galaxy.id)
    setNeighborIds(neighbors.map((item) => item.id))
    setUsedCenters((current) => new Set([...current, galaxy.id]))
    setScale(0.58)
  }

  const chooseAnotherCenter = () => {
    setCenterId(null)
    setNeighborIds([])
    setScale(0.58)
  }

  const currentMission = MISSIONS.find(([id]) => id === mode)
  const finished = scale >= 1

  return <main className="exp-page simplified">
    <div className="exp-canvas"><Canvas orthographic camera={{ position: [0, 0, 80], zoom: 11, near: 0.1, far: 200 }} dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: 'high-performance' }}>
      <UniverseScene mode={mode} scale={scale} step={step} centerId={centerId} neighborIds={neighborIds} onGalaxySelect={selectCenter} />
    </Canvas></div>

    <header className="exp-header"><button onClick={() => { window.location.hash = '' }}><span>⌂</span> 처음으로</button><div><small>EXPANDING UNIVERSE</small><h1>팽창하는 우주</h1></div><span /></header>
    <nav className="exp-mission-nav" aria-label="팽창하는 우주 활동">
      {MISSIONS.map(([id, title], index) => <button key={id} className={mode === id ? 'active' : ''} onClick={() => resetPage(id)}><span>{index + 1}</span>{title}</button>)}
    </nav>
    <section className="exp-stage-title"><small>활동 {MISSIONS.findIndex(([id]) => id === mode) + 1}</small><h2>{currentMission[1]}</h2></section>

    {mode === 'expand' && <StepActivity step={step} onNext={() => { const next = Math.min(STEP_COUNT - 1, step + 1); setStep(next); setScale(STEP_SCALES[next]) }} onReset={() => { setStep(0); setScale(STEP_SCALES[0]) }} />}
    {mode === 'change' && <SimplePlayback playing={playing} finished={finished} onPlay={() => setPlaying(true)} onReset={() => { setPlaying(false); setScale(0.58) }} />}

    {mode === 'center' && <>
      {!centerId && <section className="exp-action-box center-instruction action-pulse"><strong>{centerRuns === 0 ? '우주의 중심이라고 생각하는 은하 1개를 고르세요.' : '이번에는 다른 은하를 중심으로 골라보세요.'}</strong><span>은하를 누르면 주변 은하도 자동으로 선택됩니다.</span></section>}
      {centerId && !finished && !playing && <section className="exp-action-box center-instruction"><strong>주변 은하가 선택됐어요.</strong><span>팽창 시작을 눌러 움직임을 확인하세요.</span></section>}
      {centerId && playing && <section className="exp-action-box center-instruction"><strong>우주가 팽창하고 있어요.</strong><span>중심으로 고른 은하에서 주변 은하의 움직임을 관찰하세요.</span></section>}
      {centerId && finished && centerRuns < 2 && <section className="exp-action-box center-instruction action-pulse"><strong>이 은하에서도 주변 은하들이 모두 멀어졌어요.</strong><span>다른 은하를 중심으로 한 번 더 확인하세요.</span></section>}
      {centerId && finished && centerRuns >= 2 && <section className="exp-action-box center-instruction"><strong>어느 은하를 골라도 주변 은하들이 멀어졌어요.</strong><span>특별한 한 은하만 우주의 중심이 되는 것은 아닙니다.</span></section>}
      {centerId && !finished && <SimplePlayback playing={playing} finished={finished} onPlay={() => setPlaying(true)} onReset={() => { setPlaying(false); setScale(0.58) }} />}
      {centerId && finished && centerRuns < 2 && <div className="exp-playback compact"><button className="primary action-pulse" onClick={chooseAnotherCenter}>다른 은하 고르기</button></div>}
    </>}
  </main>
}
