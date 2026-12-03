import { useEffect, useState } from 'react'
import { Box, ButtonBase, Stack, Typography } from '@mui/material'
import fleet from '@/assets/login-fleet.jpg'
import gate from '@/assets/login-gate.jpg'
import gateAmbulance from '@/assets/login-gate-ambulance.jpg'
import { Logo } from '@/shared/layouts/TopBar'
import { Icon } from '@/shared/ui/Icon'

const SLIDES = [
  {
    image: gateAmbulance,
    position: 'center 60%',
    icon: 'wand_stars',
    title: 'Điều phối cấp cứu nhanh hơn',
    text: 'AI ghi nhận thông tin cuộc gọi, điều phối viên duyệt từng gợi ý và là người quyết định.',
  },
  {
    image: fleet,
    position: 'center',
    icon: 'route',
    title: 'Đúng xe, đúng lộ trình',
    text: 'Gợi ý đơn vị gần nhất, lộ trình theo tình trạng giao thông, thời gian đến cập nhật liên tục.',
  },
  {
    image: gate,
    position: '78% 30%',
    icon: 'local_hospital',
    title: 'Đúng bệnh viện tiếp nhận',
    text: 'Gợi ý theo chuyên khoa và mức quá tải. Một nền tảng chung cho điều phối viên, kíp cấp cứu, bệnh viện và trạm.',
  },
]

const INTERVAL_MS = 6000

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Brand panel of the sign-in screens: full-bleed photos that cross-fade, one message each.
 * Advances every 6 s, pauses while the pointer or keyboard focus is on it, and stays still when
 * the system asks for reduced motion. The segments at the bottom show progress and jump to a slide.
 */
export function LoginSlides() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [still] = useState(reducedMotion)

  useEffect(() => {
    if (paused || still) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), INTERVAL_MS)
    return () => window.clearTimeout(t)
  }, [index, paused, still])

  const slide = SLIDES[index]
  return (
    <Box
      role="region"
      aria-roledescription="carousel"
      aria-label="Giới thiệu EmerAI"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        isolation: 'isolate',
        bgcolor: '#001B3E',
        color: '#fff',
        display: { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        p: 6,
      }}
    >
      {SLIDES.map((s, n) => (
        <Box
          key={s.title}
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: -2,
            backgroundImage: `url(${s.image})`,
            backgroundSize: 'cover',
            backgroundPosition: s.position,
            opacity: n === index ? 1 : 0,
            transform: n === index && !still ? 'scale(1.06)' : 'scale(1)',
            transition: still
              ? 'none'
              : `opacity 1s ease, transform ${INTERVAL_MS + 1000}ms linear`,
          }}
        />
      ))}
      {/* Brand tint over the photo, darker at the top (logo) and much darker at the bottom (text). */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          zIndex: -1,
          background:
            'linear-gradient(180deg, rgba(0,27,62,.55) 0%, rgba(42,94,168,.25) 30%, rgba(0,27,62,.55) 58%, rgba(0,20,46,.94) 100%)',
        }}
      />

      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
        <Logo size={42} />
        <Typography sx={{ fontSize: 20, fontWeight: 500, textShadow: '0 1px 2px rgba(0,0,0,.3)' }}>
          EmerAI
        </Typography>
      </Stack>

      <Box sx={{ flex: 1 }} />

      <Box
        key={index}
        aria-live={paused ? 'polite' : 'off'}
        sx={{
          maxWidth: 520,
          animation: still ? 'none' : 'emerai-rise .7s ease both',
          '@keyframes emerai-rise': {
            from: { opacity: 0, transform: 'translateY(12px)' },
            to: { opacity: 1, transform: 'none' },
          },
        }}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'rgba(255,255,255,.14)',
            border: '1px solid rgba(255,255,255,.28)',
            mb: 2,
          }}
        >
          <Icon name={slide.icon} size={22} />
        </Box>
        <Typography
          component="h2"
          sx={{
            fontSize: 34,
            lineHeight: '42px',
            fontWeight: 600,
            letterSpacing: '-0.01em',
            textShadow: '0 2px 12px rgba(0,0,0,.35)',
          }}
        >
          {slide.title}
        </Typography>
        <Typography
          sx={{ mt: 1.5, fontSize: 16, lineHeight: '24px', color: 'rgba(255,255,255,.86)' }}
        >
          {slide.text}
        </Typography>
      </Box>

      <Stack direction="row" spacing={1} sx={{ mt: 4, mb: 3, maxWidth: 520 }}>
        {SLIDES.map((s, n) => (
          <ButtonBase
            key={s.title}
            onClick={() => setIndex(n)}
            aria-label={`Ảnh ${n + 1} trên ${SLIDES.length}: ${s.title}`}
            aria-current={n === index}
            sx={{ flex: 1, height: 20, borderRadius: 1, display: 'flex', alignItems: 'center' }}
          >
            <Box
              sx={{
                width: '100%',
                height: 3,
                borderRadius: 2,
                bgcolor: 'rgba(255,255,255,.3)',
                overflow: 'hidden',
              }}
            >
              <Box
                key={`${index}-${paused}`}
                sx={{
                  height: '100%',
                  bgcolor: '#fff',
                  width: n < index || (n === index && (paused || still)) ? '100%' : '0%',
                  animation:
                    n === index && !paused && !still
                      ? `emerai-progress ${INTERVAL_MS}ms linear forwards`
                      : 'none',
                  '@keyframes emerai-progress': { from: { width: '0%' }, to: { width: '100%' } },
                }}
              />
            </Box>
          </ButtonBase>
        ))}
      </Stack>

      <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,.7)' }}>
        Bản mẫu đồ án · Dữ liệu giả lập · v0.1
      </Typography>
    </Box>
  )
}
