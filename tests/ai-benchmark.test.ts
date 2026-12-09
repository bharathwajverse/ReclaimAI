import { describe, expect, it } from 'vitest';
import { computeMatchBreakdown } from '../server/agents/matchingAgent.js';
import type { Report } from '../shared/types.js';

function baseReport(overrides: Partial<Report>): Report {
  const now = new Date().toISOString();
  return {
    id: 'r_bench',
    type: 'lost',
    ownerId: 'u1',
    ownerName: 'Bench',
    itemName: 'Item',
    category: 'Other',
    description: 'Description',
    color: 'Black',
    brand: '',
    campusLocation: 'Central Library',
    eventTime: now,
    distinguishingAttributes: '',
    hasImage: false,
    imageStorageKey: null,
    imageMimeType: null,
    perception: null,
    status: 'open',
    isDemo: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Development-Side AI Evidence Fusion Benchmark (n=6 synthetic pairs)', () => {
  it('ranks genuine semantic matches above similar-looking distractors', () => {
    const cases = [
      {
        name: 'Semantic synonym match (earbuds vs headphones)',
        lost: baseReport({
          itemName: 'Sony Wireless Earbuds',
          category: 'Electronics',
          color: 'Black',
          brand: 'Sony',
          description: 'Black noise cancelling earbuds in grey case',
          campusLocation: 'Central Library 2nd Floor',
        }),
        trueFound: baseReport({
          type: 'found',
          ownerId: 'u2',
          itemName: 'Sony Headphones in Case',
          category: 'Electronics',
          color: 'Charcoal',
          brand: 'Sony',
          description: 'Black wireless headphones inside grey carrying case',
          campusLocation: 'Central Library Reading Room',
        }),
        distractor: baseReport({
          type: 'found',
          ownerId: 'u3',
          itemName: 'Apple AirPods White',
          category: 'Electronics',
          color: 'White',
          brand: 'Apple',
          description: 'White earbuds found at sports field',
          campusLocation: 'Sports Complex',
        }),
      },
      {
        name: 'Color & synonym match (navy rucksack vs blue backpack)',
        lost: baseReport({
          itemName: 'Navy Canvas Rucksack',
          category: 'Bags & Apparel',
          color: 'Navy',
          brand: 'Herschel',
          description: 'Navy laptop backpack with brass zipper',
          campusLocation: 'Engineering Block Lobby',
        }),
        trueFound: baseReport({
          type: 'found',
          ownerId: 'u2',
          itemName: 'Blue Herschel Backpack',
          category: 'Bags & Apparel',
          color: 'Blue',
          brand: 'Herschel',
          description: 'Blue canvas laptop bag with brass zip',
          campusLocation: 'Engineering Block Cafeteria',
        }),
        distractor: baseReport({
          type: 'found',
          ownerId: 'u3',
          itemName: 'Red Nike Backpack',
          category: 'Bags & Apparel',
          color: 'Red',
          brand: 'Nike',
          description: 'Red gym bag left in parking lot',
          campusLocation: 'South Gate Parking',
        }),
      },
      {
        name: 'Bottle vs Hydroflask synonym match',
        lost: baseReport({
          itemName: 'Insulated Blue Water Bottle',
          category: 'Accessories',
          color: 'Blue',
          brand: 'Milton',
          description: 'Blue steel water bottle with small dent',
          campusLocation: 'Auditorium',
        }),
        trueFound: baseReport({
          type: 'found',
          ownerId: 'u2',
          itemName: 'Blue Steel Flask',
          category: 'Accessories',
          color: 'Navy Blue',
          brand: 'Milton',
          description: 'Insulated blue tumbler with dent near base',
          campusLocation: 'Main Auditorium',
        }),
        distractor: baseReport({
          type: 'found',
          ownerId: 'u3',
          itemName: 'Silver Thermos',
          category: 'Accessories',
          color: 'Silver',
          brand: 'Cello',
          description: 'Silver bottle left in chemistry lab',
          campusLocation: 'Chemistry Lab',
        }),
      },
    ];

    let topRankedCorrect = 0;
    let distractorsRejected = 0;

    for (const c of cases) {
      const trueScore = computeMatchBreakdown(c.lost, c.trueFound);
      const distScore = computeMatchBreakdown(c.lost, c.distractor);
      if (trueScore.overallScore > distScore.overallScore && trueScore.overallScore >= 42) {
        topRankedCorrect++;
      }
      if (distScore.overallScore < 42) {
        distractorsRejected++;
      }
    }

    expect(topRankedCorrect).toBe(cases.length);
    expect(distractorsRejected).toBe(cases.length);
  });
});
