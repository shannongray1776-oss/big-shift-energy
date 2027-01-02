import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ANDROID_PACKAGE_NAME,
  androidAppRedirect,
  detectAndroidApp,
  hasAndroidQueryFlag,
  isAndroidAppReferrer,
  isAndroidPurchasePath,
} from '../src/lib/androidApp'

describe('Android TWA purchase hiding', () => {
  it('detects the Play app from the start query, referrer, user agent, or stored flag', () => {
    expect(hasAndroidQueryFlag('?android=1')).toBe(true)
    expect(hasAndroidQueryFlag('android=true')).toBe(true)
    expect(hasAndroidQueryFlag('?tab=dashboard')).toBe(false)
    expect(isAndroidAppReferrer(`android-app://${ANDROID_PACKAGE_NAME}`)).toBe(true)
    expect(isAndroidAppReferrer('https://bigshiftenergy.app/login')).toBe(false)
    expect(detectAndroidApp({ search: '?android=1' })).toBe(true)
    expect(detectAndroidApp({ referrer: `android-app://${ANDROID_PACKAGE_NAME}/` })).toBe(true)
    expect(detectAndroidApp({ userAgent: 'Mozilla/5.0 BigShiftEnergyAndroid' })).toBe(true)
    expect(detectAndroidApp({ stored: '1' })).toBe(true)
    expect(detectAndroidApp({ search: '', referrer: '', userAgent: 'Mozilla/5.0 Chrome' })).toBe(false)
  })

  it('sends the Android app to sign-in and blocks purchase routes', () => {
    expect(androidAppRedirect('/')).toBe('login')
    expect(androidAppRedirect('/signin')).toBe('login')
    expect(androidAppRedirect('/onboarding')).toBe('billing-notice')
    expect(androidAppRedirect('/onboarding/')).toBe('billing-notice')
    expect(androidAppRedirect('/billing')).toBe('billing-notice')
    expect(androidAppRedirect('/', '#pricing')).toBe('login')
    expect(isAndroidPurchasePath('/', '#pricing')).toBe(true)
    expect(androidAppRedirect('/login')).toBeNull()
    expect(androidAppRedirect('/app')).toBeNull()
    expect(androidAppRedirect('/demo')).toBeNull()
    expect(androidAppRedirect('/join')).toBeNull()
  })

  it('keeps website purchase entry points in source while gating them for the Android app', () => {
    const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
    const landing = readFileSync(new URL('../src/pages/LandingPage.tsx', import.meta.url), 'utf8')
    const header = readFileSync(new URL('../src/components/PublicHeader.tsx', import.meta.url), 'utf8')
    const demo = readFileSync(new URL('../src/pages/DemoPage.tsx', import.meta.url), 'utf8')
    const billing = readFileSync(new URL('../src/pages/BillingPage.tsx', import.meta.url), 'utf8')
    const onboarding = readFileSync(new URL('../src/pages/OnboardingPage.tsx', import.meta.url), 'utf8')

    expect(app).toContain('androidAppRedirect')
    expect(app).toContain('AndroidBillingNotice')
    expect(landing).toContain('Start 14-Day Trial')
    expect(landing).toContain('id="pricing"')
    expect(header).toContain('Get Started')
    expect(header).toContain('shouldHidePurchaseUi')
    expect(demo).toContain('href="/billing"')
    expect(demo).toContain('shouldHidePurchaseUi')
    expect(billing).toContain('Manage billing')
    expect(onboarding).toContain('continue to checkout')
  })
})

describe('Digital Asset Links and Play listing guardrails', () => {
  it('publishes assetlinks for the BSE package and keeps well-known files in the static build', () => {
    const assetlinks = JSON.parse(
      readFileSync(new URL('../public/.well-known/assetlinks.json', import.meta.url), 'utf8'),
    ) as Array<{ relation: string[]; target: { package_name: string; sha256_cert_fingerprints: string[] } }>
    const render = readFileSync(new URL('../render.yaml', import.meta.url), 'utf8')
    const redirects = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8')
    const manifest = readFileSync(new URL('../android/twa-manifest.json', import.meta.url), 'utf8')

    expect(assetlinks[0]?.target.package_name).toBe(ANDROID_PACKAGE_NAME)
    expect(assetlinks[0]?.relation).toEqual(['delegate_permission/common.handle_all_urls'])
    expect(assetlinks[0]?.target.sha256_cert_fingerprints).toEqual([
      'EE:0F:84:A6:49:BD:20:AF:91:FC:CB:1F:23:97:7B:14:62:4E:86:C6:91:71:12:90:8F:DB:CE:00:BD:9F:B1:58',
      '72:BD:FB:BF:43:B5:BA:B0:2C:76:A5:61:6A:1B:E6:68:E5:FF:1C:8D:2F:81:CB:BD:4F:5F:D6:1E:01:1A:52:8D',
      'ED:28:21:95:74:3C:10:35:90:91:55:9C:04:1F:1C:49:B9:7B:B5:19:05:C6:77:1D:39:78:BD:77:16:D4:D3:26',
    ])
    expect(render).toContain('source: /*')
    expect(render).toContain('/.well-known/assetlinks.json')
    expect(redirects).toContain('/.well-known/assetlinks.json')
    expect(manifest).toContain(ANDROID_PACKAGE_NAME)
    expect(manifest).toContain('/app?android=1')
    expect(manifest).toContain('"minSdkVersion": 24')
    expect(manifest).toContain('"appVersionCode": 2')
  })

  it('keeps Play listing copy free of pricing, facility names, and tracker language', () => {
    const listing = readFileSync(new URL('../play/listing.md', import.meta.url), 'utf8')
    expect(listing).toMatch(/short description/i)
    expect(listing).not.toMatch(/tracker|tracking/i)
    expect(listing).not.toMatch(/Huntingdon|Oakridge|SolReviva|\$\d|LPN/i)
    expect(listing).toMatch(/Assistant Director of Nursing|ADON/)
  })
})
