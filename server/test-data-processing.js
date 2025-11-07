/**
 * Test script for Data Processing Services
 * Run with: node test-data-processing.js
 */

const { parseAdRow, parseAudienceRow, sumTotals } = require('./services/dataProcessingService');
const { processDetailedTargeting } = require('./services/targetingService');

// Sample data from Facebook API (mock data)
const sampleInsight = {
  ad_id: '123456789',
  ad_name: 'Test Ad',
  campaign_name: 'Test Campaign',
  adset_name: 'Test AdSet',
  adset_id: '987654321',
  spend: '100.50',
  impressions: '5000',
  clicks: '250',
  reach: '4000',
  frequency: '1.25',
  ctr: '5.0',
  cpc: '0.40',
  cpm: '20.10',
  cpp: '0.025',
  inline_link_clicks: '200',
  inline_link_click_ctr: '4.0',
  cost_per_inline_link_click: '0.50',
  unique_clicks: '220',
  unique_ctr: '4.4',
  cost_per_unique_click: '0.45',
  inline_post_engagement: '150',
  cost_per_inline_post_engagement: '0.67',
  actions: [
    { action_type: 'purchase', value: '10' },
    { action_type: 'add_to_cart', value: '25' },
    { action_type: 'lead', value: '5' },
    { action_type: 'link_click', value: '200' },
    { action_type: 'post_engagement', value: '150' }
  ],
  action_values: [
    { action_type: 'purchase', value: '5000.00' },
    { action_type: 'add_to_cart', value: '2500.00' }
  ],
  video_play_actions: [{ value: '1000' }],
  video_3_sec_watched_actions: [{ value: '800' }],
  video_15_sec_watched_actions: [{ value: '600' }],
  video_p25_watched_actions: [{ value: '500' }],
  video_p50_watched_actions: [{ value: '400' }],
  video_p75_watched_actions: [{ value: '300' }],
  video_p95_watched_actions: [{ value: '200' }],
  video_p100_watched_actions: [{ value: '100' }],
  video_avg_time_watched_actions: [{ value: '15.5' }],
  video_thruplay_watched_actions: [{ value: '150' }],
  cost_per_thruplay: [{ value: '0.67' }],
  outbound_clicks: [{ value: '180' }],
  outbound_clicks_ctr: [{ value: '3.6' }],
  cost_per_outbound_click: [{ value: '0.56' }],
  unique_outbound_clicks: [{ value: '190' }],
  quality_ranking: 'ABOVE_AVERAGE',
  engagement_rate_ranking: 'ABOVE_AVERAGE',
  conversion_rate_ranking: 'ABOVE_AVERAGE'
};

const sampleCreative = {
  effective_object_story_id: '123456789_987654321'
};

const sampleStatus = {
  status: 'ACTIVE',
  effective_status: 'ACTIVE'
};

const sampleAudienceRow = {
  age: '25-34',
  gender: 'male',
  spend: '100.50',
  impressions: '5000',
  clicks: '250',
  reach: '4000',
  frequency: '1.25',
  ctr: '5.0',
  cpc: '0.40',
  cpm: '20.10',
  cpp: '0.025',
  inline_link_clicks: '200',
  inline_link_click_ctr: '4.0',
  cost_per_inline_link_click: '0.50',
  unique_clicks: '220',
  unique_ctr: '4.4',
  cost_per_unique_click: '0.45',
  inline_post_engagement: '150',
  cost_per_inline_post_engagement: '0.67',
  actions: [
    { action_type: 'purchase', value: '10' },
    { action_type: 'add_to_cart', value: '25' },
    { action_type: 'lead', value: '5' }
  ],
  action_values: [
    { action_type: 'purchase', value: '5000.00' }
  ],
  outbound_clicks: [{ value: '180' }],
  outbound_clicks_ctr: [{ value: '3.6' }],
  cost_per_outbound_click: [{ value: '0.56' }]
};

console.log('🧪 Testing Data Processing Services...\n');

// Test 1: parseAdRow
console.log('1️⃣ Testing parseAdRow...');
try {
  const parsedAd = parseAdRow(sampleInsight, sampleCreative, sampleStatus);
  if (parsedAd) {
    console.log('✅ parseAdRow: Success');
    console.log(`   - Ad ID: ${parsedAd.id}`);
    console.log(`   - Ad Name: ${parsedAd.name}`);
    console.log(`   - Spend: ${parsedAd.spend}`);
    console.log(`   - Impressions: ${parsedAd.impressions}`);
    console.log(`   - Clicks: ${parsedAd.clicks}`);
    console.log(`   - Purchase: ${parsedAd.purchase}`);
    console.log(`   - Purchase Value: ${parsedAd.purchase_value}`);
    console.log(`   - ROAS: ${parsedAd.roas.toFixed(2)}`);
    console.log(`   - Status: ${parsedAd.status}`);
    console.log(`   - Video Play: ${parsedAd.video_play}`);
    console.log(`   - Video View 3s: ${parsedAd.video_view_3s}`);
    console.log(`   - Video View 15s: ${parsedAd.video_view_15s}`);
  } else {
    console.log('❌ parseAdRow: Failed (returned null)');
  }
} catch (error) {
  console.log('❌ parseAdRow: Error -', error.message);
}

console.log('\n');

// Test 2: parseAudienceRow
console.log('2️⃣ Testing parseAudienceRow...');
try {
  const parsedAudience = parseAudienceRow(sampleAudienceRow);
  if (parsedAudience) {
    console.log('✅ parseAudienceRow: Success');
    console.log(`   - Spend: ${parsedAudience.spend}`);
    console.log(`   - Impressions: ${parsedAudience.impressions}`);
    console.log(`   - Clicks: ${parsedAudience.clicks}`);
    console.log(`   - Reach: ${parsedAudience.reach}`);
    console.log(`   - Purchase: ${parsedAudience.purchase}`);
    console.log(`   - Purchase Value: ${parsedAudience.purchase_value}`);
    console.log(`   - ROAS: ${parsedAudience.roas.toFixed(2)}`);
  } else {
    console.log('❌ parseAudienceRow: Failed (returned null)');
  }
} catch (error) {
  console.log('❌ parseAudienceRow: Error -', error.message);
}

console.log('\n');

// Test 3: sumTotals
console.log('3️⃣ Testing sumTotals...');
try {
  const parsedAd1 = parseAdRow(sampleInsight, sampleCreative, sampleStatus);
  const parsedAd2 = parseAdRow({
    ...sampleInsight,
    ad_id: '999999999',
    ad_name: 'Test Ad 2',
    spend: '50.25',
    impressions: '2500',
    clicks: '125',
    reach: '2000'
  }, sampleCreative, sampleStatus);
  
  if (parsedAd1 && parsedAd2) {
    const totals = sumTotals([parsedAd1, parsedAd2]);
    console.log('✅ sumTotals: Success');
    console.log(`   - Total Spend: ${totals.spend}`);
    console.log(`   - Total Impressions: ${totals.impressions}`);
    console.log(`   - Total Clicks: ${totals.clicks}`);
    console.log(`   - Total Reach: ${totals.reach}`);
    console.log(`   - Total Purchase: ${totals.purchase}`);
    console.log(`   - Total Purchase Value: ${totals.purchase_value}`);
    console.log(`   - Average CTR: ${totals.ctr.toFixed(2)}%`);
    console.log(`   - Average CPC: ${totals.cpc.toFixed(2)}`);
    console.log(`   - Average CPM: ${totals.cpm.toFixed(2)}`);
    console.log(`   - ROAS: ${totals.roas.toFixed(2)}`);
  } else {
    console.log('❌ sumTotals: Failed (parseAdRow returned null)');
  }
} catch (error) {
  console.log('❌ sumTotals: Error -', error.message);
}

console.log('\n');

// Test 4: processDetailedTargeting
console.log('4️⃣ Testing processDetailedTargeting...');
try {
  const parsedAd1 = parseAdRow({
    ...sampleInsight,
    ad_id: '111111111',
    adset_id: '999999999'
  }, sampleCreative, sampleStatus);
  
  const sampleTargeting = {
    '999999999': {
      interests: [
        { id: '6003107902433', name: 'Technology' },
        { id: '6003107902434', name: 'Gaming' }
      ],
      behaviors: [
        { id: '6003107902435', name: 'Mobile Device Users' }
      ],
      age_min: 25,
      age_max: 34,
      genders: [1, 2],
      custom_audiences: [
        { id: '123456789', name: 'Custom Audience 1' }
      ]
    }
  };
  
  const sampleInsights = [
    {
      ad_id: '111111111',
      reach: '4000',
      impressions: '5000',
      spend: '100.50',
      clicks: '250',
      frequency: '1.25',
      ctr: '5.0',
      cpc: '0.40',
      cpm: '20.10',
      cpp: '0.025',
      inline_link_clicks: '200',
      unique_clicks: '220',
      inline_post_engagement: '150',
      actions: [
        { action_type: 'purchase', value: '10' },
        { action_type: 'add_to_cart', value: '25' }
      ],
      action_values: [
        { action_type: 'purchase', value: '5000.00' }
      ]
    }
  ];
  
  if (parsedAd1) {
    const targeting = processDetailedTargeting(
      [parsedAd1],
      sampleTargeting,
      sampleInsights
    );
    
    console.log('✅ processDetailedTargeting: Success');
    console.log(`   - Interests: ${targeting.interests.length} items`);
    console.log(`   - Behaviors: ${targeting.behaviors.length} items`);
    console.log(`   - Demographics: ${targeting.demographics.length} items`);
    console.log(`   - Custom Audiences: ${targeting.custom_audiences.length} items`);
    console.log(`   - Lookalike Audiences: ${targeting.lookalike_audiences.length} items`);
    
    if (targeting.interests.length > 0) {
      console.log(`   - First Interest: ${targeting.interests[0].name} (Spend: ${targeting.interests[0].spend})`);
    }
  } else {
    console.log('❌ processDetailedTargeting: Failed (parseAdRow returned null)');
  }
} catch (error) {
  console.log('❌ processDetailedTargeting: Error -', error.message);
  console.error(error);
}

console.log('\n✅ All tests completed!');

