import { angleDelta, compassPoint, distanceToKaabaKm, normalizeDegrees, qiblaBearing, smoothHeading } from '@/core/qibla';

describe('Qibla', () => {
  it('matches published Qibla bearings', () => {
    expect(qiblaBearing(40.7128, -74.006)).toBeCloseTo(58.5, 0); // New York
    expect(qiblaBearing(51.5074, -0.1278)).toBeCloseTo(119.0, 0); // London
    expect(qiblaBearing(24.8607, 67.0011)).toBeCloseTo(267.9, 0); // Karachi
    expect(qiblaBearing(-6.2088, 106.8456)).toBeCloseTo(295.1, 0); // Jakarta
  });

  it('measures great-circle distance to the Kaaba', () => {
    expect(distanceToKaabaKm(24.8607, 67.0011)).toBeGreaterThan(2750); // Karachi ≈ 2,800 km
    expect(distanceToKaabaKm(24.8607, 67.0011)).toBeLessThan(2850);
    expect(distanceToKaabaKm(21.4225, 39.8262)).toBeLessThan(1);
  });

  it('handles angle wrap-around', () => {
    expect(normalizeDegrees(-10)).toBe(350);
    expect(normalizeDegrees(370)).toBe(10);
    expect(angleDelta(10, 350)).toBe(20);
    expect(angleDelta(350, 10)).toBe(-20);
    expect(normalizeDegrees(smoothHeading(359, 1, 0.5))).toBeCloseTo(0, 5);
    expect(compassPoint(0)).toBe('N');
    expect(compassPoint(268)).toBe('W');
  });
});
