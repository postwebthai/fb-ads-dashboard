/**
 * Targeting Service
 * Processes detailed targeting data from Facebook Ads
 */

const logger = require('../utils/logger');

/**
 * Convert object to array
 * @param {Object} obj - Object to convert
 * @returns {Array} Array of object values
 */
function convertObjectToArray(obj) {
  if (!obj || typeof obj !== 'object') return [];
  const arr = [];
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      arr.push(obj[key]);
    }
  }
  return arr;
}

/**
 * Process detailed targeting data
 * @param {Array} ads - Array of parsed ad objects
 * @param {Object} targetingMap - Map of adset_id to targeting data
 * @param {Array} insights - Raw insights data from Facebook API
 * @returns {Object} Processed targeting data
 */
function processDetailedTargeting(ads, targetingMap, insights) {
  const result = {
    interests: {},
    behaviors: {},
    demographics: {},
    custom_audiences: {},
    lookalike_audiences: {}
  };

  // Safety checks
  if (!ads || !Array.isArray(ads)) {
    logger.warn('processDetailedTargeting: No ads provided or not an array', { ads });
    return result;
  }
  if (!insights || !Array.isArray(insights)) {
    logger.warn('processDetailedTargeting: No insights provided or not an array', { insights });
    return result;
  }
  if (!targetingMap || typeof targetingMap !== 'object') {
    logger.warn('processDetailedTargeting: No targetingMap provided or not an object', { targetingMap });
    return result;
  }

  logger.info('Processing detailed targeting', {
    adsCount: ads.length,
    targetingMapKeys: Object.keys(targetingMap).length,
    insightsCount: insights.length
  });

  // Create map from ad_id to metrics
  const adMetricsMap = {};
  insights.forEach(r => {
    if (r.ad_id) {
      const actions = Array.isArray(r.actions) ? r.actions : [];
      const values = Array.isArray(r.action_values) ? r.action_values : [];

      function getAct(t) {
        const found = actions.find(x => x.action_type === t);
        return parseFloat(found ? found.value : 0);
      }

      function getVal(t) {
        const found = values.find(x => x.action_type === t);
        return parseFloat(found ? found.value : 0);
      }

      let metaPurchase = 0;
      metaPurchase = getAct('onsite_conversion.purchase');
      if (metaPurchase === 0) metaPurchase = getAct('onsite_app_purchase');
      if (metaPurchase === 0) metaPurchase = getAct('onsite_web_app_purchase');
      if (metaPurchase === 0) metaPurchase = getAct('purchase');

      let metaPurchaseValue = 0;
      metaPurchaseValue = getVal('onsite_conversion.purchase');
      if (metaPurchaseValue === 0) metaPurchaseValue = getVal('onsite_app_purchase');
      if (metaPurchaseValue === 0) metaPurchaseValue = getVal('onsite_web_app_purchase');
      if (metaPurchaseValue === 0) metaPurchaseValue = getVal('purchase');

      adMetricsMap[r.ad_id] = {
        reach: Number(r.reach) || 0,
        impressions: Number(r.impressions) || 0,
        spend: Number(r.spend) || 0,
        clicks: Number(r.clicks) || 0,
        frequency: parseFloat(r.frequency) || 0,
        ctr: parseFloat(r.ctr) || 0,
        cpc: parseFloat(r.cpc) || 0,
        cpm: parseFloat(r.cpm) || 0,
        cpp: parseFloat(r.cpp) || 0,
        inline_link_clicks: Number(r.inline_link_clicks) || 0,
        unique_clicks: Number(r.unique_clicks) || 0,
        inline_post_engagement: Number(r.inline_post_engagement) || 0,
        purchase: metaPurchase,
        purchase_value: metaPurchaseValue,
        cost_per_purchase: metaPurchase > 0 ? (Number(r.spend) || 0) / metaPurchase : 0,
        roas: (Number(r.spend) || 0) > 0 ? metaPurchaseValue / (Number(r.spend) || 0) : 0,
        add_to_cart: getAct('add_to_cart'),
        lead: getAct('lead'),
        view_content: getAct('view_content'),
        link_click: getAct('link_click'),
        landing_page_view: getAct('landing_page_view'),
        post_engagement: getAct('post_engagement'),
        messaging_conversation_started: getAct('onsite_conversion.messaging_conversation_started_7d')
      };
    }
  });

  // Process each ad
  if (ads && Array.isArray(ads)) {
    let processedCount = 0;
    let skippedCount = 0;
    
    ads.forEach(ad => {
      if (!ad || !ad.adset_id || !targetingMap[ad.adset_id]) {
        skippedCount++;
        return;
      }

      processedCount++;
      const targeting = targetingMap[ad.adset_id];
      const adId = ad.id;
      const metrics = adMetricsMap[adId] || {};

      // Process Interests
      let interestsToProcess = [];
      if (targeting.interests && Array.isArray(targeting.interests)) {
        interestsToProcess = interestsToProcess.concat(targeting.interests);
      }
      if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
        targeting.flexible_spec.forEach(spec => {
          if (spec.interests && Array.isArray(spec.interests)) {
            interestsToProcess = interestsToProcess.concat(spec.interests);
          }
        });
      }

      interestsToProcess.forEach(interest => {
        const key = interest.id || interest.name || 'Unknown';
        const name = interest.name || interest.id || 'Unknown';

        if (!result.interests[key]) {
          result.interests[key] = {
            name: name,
            reach: 0,
            impressions: 0,
            spend: 0,
            clicks: 0,
            frequency: 0,
            ctr: 0,
            cpc: 0,
            cpm: 0,
            cpp: 0,
            inline_link_clicks: 0,
            unique_clicks: 0,
            inline_post_engagement: 0,
            purchase: 0,
            purchase_value: 0,
            cost_per_purchase: 0,
            roas: 0,
            add_to_cart: 0,
            lead: 0,
            view_content: 0,
            link_click: 0,
            landing_page_view: 0,
            post_engagement: 0,
            messaging_conversation_started: 0,
            ad_count: 0
          };
        }

        result.interests[key].reach += metrics.reach || 0;
        result.interests[key].impressions += metrics.impressions || 0;
        result.interests[key].spend += metrics.spend || 0;
        result.interests[key].clicks += metrics.clicks || 0;
        result.interests[key].frequency += metrics.frequency || 0;
        result.interests[key].inline_link_clicks += metrics.inline_link_clicks || 0;
        result.interests[key].unique_clicks += metrics.unique_clicks || 0;
        result.interests[key].inline_post_engagement += metrics.inline_post_engagement || 0;
        result.interests[key].purchase += metrics.purchase || 0;
        result.interests[key].purchase_value += metrics.purchase_value || 0;
        result.interests[key].add_to_cart += metrics.add_to_cart || 0;
        result.interests[key].lead += metrics.lead || 0;
        result.interests[key].view_content += metrics.view_content || 0;
        result.interests[key].link_click += metrics.link_click || 0;
        result.interests[key].landing_page_view += metrics.landing_page_view || 0;
        result.interests[key].post_engagement += metrics.post_engagement || 0;
        result.interests[key].messaging_conversation_started += metrics.messaging_conversation_started || 0;
        result.interests[key].ad_count += 1;
      });

      // Process Behaviors
      let behaviorsToProcess = [];
      if (targeting.behaviors && Array.isArray(targeting.behaviors)) {
        behaviorsToProcess = behaviorsToProcess.concat(targeting.behaviors);
      }
      if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
        targeting.flexible_spec.forEach(spec => {
          if (spec.behaviors && Array.isArray(spec.behaviors)) {
            behaviorsToProcess = behaviorsToProcess.concat(spec.behaviors);
          }
        });
      }

      behaviorsToProcess.forEach(behavior => {
        const key = behavior.id || behavior.name || 'Unknown';
        const name = behavior.name || behavior.id || 'Unknown';

        if (!result.behaviors[key]) {
          result.behaviors[key] = {
            name: name,
            reach: 0,
            impressions: 0,
            spend: 0,
            clicks: 0,
            frequency: 0,
            ctr: 0,
            cpc: 0,
            cpm: 0,
            cpp: 0,
            inline_link_clicks: 0,
            unique_clicks: 0,
            inline_post_engagement: 0,
            purchase: 0,
            purchase_value: 0,
            cost_per_purchase: 0,
            roas: 0,
            add_to_cart: 0,
            lead: 0,
            view_content: 0,
            link_click: 0,
            landing_page_view: 0,
            post_engagement: 0,
            messaging_conversation_started: 0,
            ad_count: 0
          };
        }

        result.behaviors[key].reach += metrics.reach || 0;
        result.behaviors[key].impressions += metrics.impressions || 0;
        result.behaviors[key].spend += metrics.spend || 0;
        result.behaviors[key].clicks += metrics.clicks || 0;
        result.behaviors[key].frequency += metrics.frequency || 0;
        result.behaviors[key].inline_link_clicks += metrics.inline_link_clicks || 0;
        result.behaviors[key].unique_clicks += metrics.unique_clicks || 0;
        result.behaviors[key].inline_post_engagement += metrics.inline_post_engagement || 0;
        result.behaviors[key].purchase += metrics.purchase || 0;
        result.behaviors[key].purchase_value += metrics.purchase_value || 0;
        result.behaviors[key].add_to_cart += metrics.add_to_cart || 0;
        result.behaviors[key].lead += metrics.lead || 0;
        result.behaviors[key].view_content += metrics.view_content || 0;
        result.behaviors[key].link_click += metrics.link_click || 0;
        result.behaviors[key].landing_page_view += metrics.landing_page_view || 0;
        result.behaviors[key].post_engagement += metrics.post_engagement || 0;
        result.behaviors[key].messaging_conversation_started += metrics.messaging_conversation_started || 0;
        result.behaviors[key].ad_count += 1;
      });

      // Process Demographics
      if (targeting.age_min && targeting.age_max) {
        const ageKey = `${targeting.age_min}-${targeting.age_max}`;
        if (!result.demographics[ageKey]) {
          result.demographics[ageKey] = {
            name: `Age ${targeting.age_min}-${targeting.age_max}`,
            reach: 0,
            impressions: 0,
            spend: 0,
            clicks: 0,
            frequency: 0,
            ctr: 0,
            cpc: 0,
            cpm: 0,
            cpp: 0,
            inline_link_clicks: 0,
            unique_clicks: 0,
            inline_post_engagement: 0,
            purchase: 0,
            purchase_value: 0,
            cost_per_purchase: 0,
            roas: 0,
            add_to_cart: 0,
            lead: 0,
            view_content: 0,
            link_click: 0,
            landing_page_view: 0,
            post_engagement: 0,
            messaging_conversation_started: 0,
            ad_count: 0
          };
        }

        Object.keys(metrics).forEach(metric => {
          if (result.demographics[ageKey][metric] !== undefined) {
            result.demographics[ageKey][metric] += metrics[metric] || 0;
          }
        });
        result.demographics[ageKey].ad_count += 1;
      }

      if (targeting.genders && Array.isArray(targeting.genders)) {
        targeting.genders.forEach(gender => {
          const key = `gender_${gender}`;
          const genderName = gender === 1 ? 'Female' : gender === 2 ? 'Male' : 'All';
          if (!result.demographics[key]) {
            result.demographics[key] = {
              name: `Gender: ${genderName}`,
              reach: 0,
              impressions: 0,
              spend: 0,
              clicks: 0,
              frequency: 0,
              ctr: 0,
              cpc: 0,
              cpm: 0,
              cpp: 0,
              inline_link_clicks: 0,
              unique_clicks: 0,
              inline_post_engagement: 0,
              purchase: 0,
              purchase_value: 0,
              cost_per_purchase: 0,
              roas: 0,
              add_to_cart: 0,
              lead: 0,
              view_content: 0,
              link_click: 0,
              landing_page_view: 0,
              post_engagement: 0,
              messaging_conversation_started: 0,
              ad_count: 0
            };
          }

          Object.keys(metrics).forEach(metric => {
            if (result.demographics[key][metric] !== undefined) {
              result.demographics[key][metric] += metrics[metric] || 0;
            }
          });
          result.demographics[key].ad_count += 1;
        });
      }

      if (targeting.geo_locations && targeting.geo_locations.cities && Array.isArray(targeting.geo_locations.cities)) {
        targeting.geo_locations.cities.forEach(city => {
          const key = `city_${city.key || city.name || 'Unknown'}`;
          const name = city.name || city.key || 'Unknown';
          if (!result.demographics[key]) {
            result.demographics[key] = {
              name: `City: ${name}`,
              reach: 0,
              impressions: 0,
              spend: 0,
              clicks: 0,
              frequency: 0,
              ctr: 0,
              cpc: 0,
              cpm: 0,
              cpp: 0,
              inline_link_clicks: 0,
              unique_clicks: 0,
              inline_post_engagement: 0,
              purchase: 0,
              purchase_value: 0,
              cost_per_purchase: 0,
              roas: 0,
              add_to_cart: 0,
              lead: 0,
              view_content: 0,
              link_click: 0,
              landing_page_view: 0,
              post_engagement: 0,
              messaging_conversation_started: 0,
              ad_count: 0
            };
          }

          Object.keys(metrics).forEach(metric => {
            if (result.demographics[key][metric] !== undefined) {
              result.demographics[key][metric] += metrics[metric] || 0;
            }
          });
          result.demographics[key].ad_count += 1;
        });
      }

      // Process Custom Audiences
      let customAudiencesToProcess = [];
      if (targeting.custom_audiences && Array.isArray(targeting.custom_audiences)) {
        customAudiencesToProcess = customAudiencesToProcess.concat(targeting.custom_audiences);
      }
      if (targeting.audiences && Array.isArray(targeting.audiences)) {
        customAudiencesToProcess = customAudiencesToProcess.concat(targeting.audiences);
      }
      if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
        targeting.flexible_spec.forEach(spec => {
          if (spec.custom_audiences && Array.isArray(spec.custom_audiences)) {
            customAudiencesToProcess = customAudiencesToProcess.concat(spec.custom_audiences);
          }
          if (spec.audiences && Array.isArray(spec.audiences)) {
            customAudiencesToProcess = customAudiencesToProcess.concat(spec.audiences);
          }
        });
      }

      customAudiencesToProcess.forEach(audience => {
        const audienceId = audience.id || 'unknown';
        const audienceName = audience.name || (`Custom Audience ${audienceId}`);
        const key = `custom_${audienceId}`;

        if (!result.custom_audiences[key]) {
          result.custom_audiences[key] = {
            name: audienceName,
            reach: 0,
            impressions: 0,
            spend: 0,
            clicks: 0,
            frequency: 0,
            ctr: 0,
            cpc: 0,
            cpm: 0,
            cpp: 0,
            inline_link_clicks: 0,
            unique_clicks: 0,
            inline_post_engagement: 0,
            purchase: 0,
            purchase_value: 0,
            cost_per_purchase: 0,
            roas: 0,
            add_to_cart: 0,
            lead: 0,
            view_content: 0,
            link_click: 0,
            landing_page_view: 0,
            post_engagement: 0,
            messaging_conversation_started: 0,
            ad_count: 0
          };
        }

        result.custom_audiences[key].reach += metrics.reach || 0;
        result.custom_audiences[key].impressions += metrics.impressions || 0;
        result.custom_audiences[key].spend += metrics.spend || 0;
        result.custom_audiences[key].clicks += metrics.clicks || 0;
        result.custom_audiences[key].frequency += metrics.frequency || 0;
        result.custom_audiences[key].inline_link_clicks += metrics.inline_link_clicks || 0;
        result.custom_audiences[key].unique_clicks += metrics.unique_clicks || 0;
        result.custom_audiences[key].inline_post_engagement += metrics.inline_post_engagement || 0;
        result.custom_audiences[key].purchase += metrics.purchase || 0;
        result.custom_audiences[key].purchase_value += metrics.purchase_value || 0;
        result.custom_audiences[key].add_to_cart += metrics.add_to_cart || 0;
        result.custom_audiences[key].lead += metrics.lead || 0;
        result.custom_audiences[key].view_content += metrics.view_content || 0;
        result.custom_audiences[key].link_click += metrics.link_click || 0;
        result.custom_audiences[key].landing_page_view += metrics.landing_page_view || 0;
        result.custom_audiences[key].post_engagement += metrics.post_engagement || 0;
        result.custom_audiences[key].messaging_conversation_started += metrics.messaging_conversation_started || 0;
        result.custom_audiences[key].ad_count += 1;
      });

      // Process Lookalike Audiences
      let lookalikeToProcess = [];
      if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
        targeting.flexible_spec.forEach(spec => {
          if (spec.lookalike_spec && Array.isArray(spec.lookalike_spec)) {
            lookalikeToProcess = lookalikeToProcess.concat(spec.lookalike_spec);
          }
        });
      }
      if (targeting.lookalike_spec && Array.isArray(targeting.lookalike_spec)) {
        lookalikeToProcess = lookalikeToProcess.concat(targeting.lookalike_spec);
      }

      lookalikeToProcess.forEach(lookalike => {
        const ratio = lookalike.ratio || 1;
        const key = `lookalike_${ratio}`;

        if (!result.lookalike_audiences[key]) {
          result.lookalike_audiences[key] = {
            name: `Lookalike ${ratio}%`,
            reach: 0,
            impressions: 0,
            spend: 0,
            clicks: 0,
            frequency: 0,
            ctr: 0,
            cpc: 0,
            cpm: 0,
            cpp: 0,
            inline_link_clicks: 0,
            unique_clicks: 0,
            inline_post_engagement: 0,
            purchase: 0,
            purchase_value: 0,
            cost_per_purchase: 0,
            roas: 0,
            add_to_cart: 0,
            lead: 0,
            view_content: 0,
            link_click: 0,
            landing_page_view: 0,
            post_engagement: 0,
            messaging_conversation_started: 0,
            ad_count: 0
          };
        }

        result.lookalike_audiences[key].reach += metrics.reach || 0;
        result.lookalike_audiences[key].impressions += metrics.impressions || 0;
        result.lookalike_audiences[key].spend += metrics.spend || 0;
        result.lookalike_audiences[key].clicks += metrics.clicks || 0;
        result.lookalike_audiences[key].frequency += metrics.frequency || 0;
        result.lookalike_audiences[key].inline_link_clicks += metrics.inline_link_clicks || 0;
        result.lookalike_audiences[key].unique_clicks += metrics.unique_clicks || 0;
        result.lookalike_audiences[key].inline_post_engagement += metrics.inline_post_engagement || 0;
        result.lookalike_audiences[key].purchase += metrics.purchase || 0;
        result.lookalike_audiences[key].purchase_value += metrics.purchase_value || 0;
        result.lookalike_audiences[key].add_to_cart += metrics.add_to_cart || 0;
        result.lookalike_audiences[key].lead += metrics.lead || 0;
        result.lookalike_audiences[key].view_content += metrics.view_content || 0;
        result.lookalike_audiences[key].link_click += metrics.link_click || 0;
        result.lookalike_audiences[key].landing_page_view += metrics.landing_page_view || 0;
        result.lookalike_audiences[key].post_engagement += metrics.post_engagement || 0;
        result.lookalike_audiences[key].messaging_conversation_started += metrics.messaging_conversation_started || 0;
        result.lookalike_audiences[key].ad_count += 1;
      });
    });
    
    logger.info('Processed ads for targeting', {
      processedCount,
      skippedCount,
      totalAds: ads.length
    });
  }

  // Calculate averages and final metrics
  ['interests', 'behaviors', 'demographics', 'custom_audiences', 'lookalike_audiences'].forEach(type => {
    for (const key in result[type]) {
      const item = result[type][key];
      if (item.ad_count > 0) {
        item.frequency = item.reach > 0 ? item.impressions / item.reach : 0;
        item.ctr = item.impressions > 0 ? (item.clicks / item.impressions) * 100 : 0;
        item.cpc = item.clicks > 0 ? item.spend / item.clicks : 0;
        item.cpm = item.impressions > 0 ? (item.spend / item.impressions) * 1000 : 0;
        item.cpp = item.reach > 0 ? item.spend / item.reach : 0;
        item.cost_per_purchase = item.purchase > 0 ? item.spend / item.purchase : 0;
        item.roas = item.spend > 0 ? item.purchase_value / item.spend : 0;
      }
    }
  });

  // Convert to arrays for easier rendering
  result.interests = convertObjectToArray(result.interests);
  result.behaviors = convertObjectToArray(result.behaviors);
  result.demographics = convertObjectToArray(result.demographics);
  result.custom_audiences = convertObjectToArray(result.custom_audiences);
  result.lookalike_audiences = convertObjectToArray(result.lookalike_audiences);

  logger.info('Detailed Targeting Summary', {
    interests: result.interests.length,
    behaviors: result.behaviors.length,
    demographics: result.demographics.length,
    custom_audiences: result.custom_audiences.length,
    lookalike_audiences: result.lookalike_audiences.length
  });

  return result;
}

module.exports = {
  processDetailedTargeting,
  convertObjectToArray
};

