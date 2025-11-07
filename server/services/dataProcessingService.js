/**
 * Data Processing Service
 * Handles parsing and processing of Facebook Ads data
 */

const logger = require('../utils/logger');

/**
 * Parse ad row data from Facebook API response
 * @param {Object} r - Raw insight data from Facebook API
 * @param {Object} creative - Creative data (optional)
 * @param {Object} status - Status data (optional)
 * @returns {Object} Parsed ad data
 */
function parseAdRow(r, creative = null, status = null) {
  try {
    const actions = Array.isArray(r.actions) ? r.actions : [];
    const values = Array.isArray(r.action_values) ? r.action_values : [];
    const costPerAction = Array.isArray(r.cost_per_action_type) ? r.cost_per_action_type : [];
    const videoActions = Array.isArray(r.video_thruplay_watched_actions) ? r.video_thruplay_watched_actions : [];
    const videoPlayActions = Array.isArray(r.video_play_actions) ? r.video_play_actions : [];
    const video30sActions = Array.isArray(r.video_30_sec_watched_actions) ? r.video_30_sec_watched_actions : [];
    const video15sActions = Array.isArray(r.video_15_sec_watched_actions) ? r.video_15_sec_watched_actions : [];
    // video_3_sec_watched_actions is not a valid field in Facebook API
    // We'll get it from actions array instead if available
    const video3sActions = [];
    const videoP25Actions = Array.isArray(r.video_p25_watched_actions) ? r.video_p25_watched_actions : [];
    const videoP50Actions = Array.isArray(r.video_p50_watched_actions) ? r.video_p50_watched_actions : [];
    const videoP75Actions = Array.isArray(r.video_p75_watched_actions) ? r.video_p75_watched_actions : [];
    const videoP95Actions = Array.isArray(r.video_p95_watched_actions) ? r.video_p95_watched_actions : [];
    const videoP100Actions = Array.isArray(r.video_p100_watched_actions) ? r.video_p100_watched_actions : [];
    const videoAvgTimeActions = Array.isArray(r.video_avg_time_watched_actions) ? r.video_avg_time_watched_actions : [];
    const conversions = Array.isArray(r.conversions) ? r.conversions : [];
    const conversionValues = Array.isArray(r.conversion_values) ? r.conversion_values : [];

    function getAct(t) {
      const found = actions.find(x => x.action_type === t);
      return parseFloat(found ? found.value : 0);
    }

    function getVal(t) {
      const found = values.find(x => x.action_type === t);
      return parseFloat(found ? found.value : 0);
    }

    function getCost(t) {
      const found = costPerAction.find(x => x.action_type === t);
      return parseFloat(found ? found.value : 0);
    }

    function getConv(t, window) {
      try {
        if (!conversions || !Array.isArray(conversions)) return 0;
        const found = conversions.find(x => x.action_type === t && x.attribution_window === window);
        return parseFloat(found ? found.value : 0);
      } catch (e) {
        return 0;
      }
    }

    function getConvVal(t, window) {
      try {
        if (!conversionValues || !Array.isArray(conversionValues)) return 0;
        const found = conversionValues.find(x => x.action_type === t && x.attribution_window === window);
        return parseFloat(found ? found.value : 0);
      } catch (e) {
        return 0;
      }
    }

    const adId = r.ad_id || '';
    let effectiveObjectStoryId = null;
    let postUrl = '';
    let imageUrl = null;

    if (creative) {
      effectiveObjectStoryId = creative.effective_object_story_id || null;
      imageUrl = creative.image_url || null;
    }

    if (effectiveObjectStoryId && effectiveObjectStoryId.indexOf('_') > -1) {
      const parts = effectiveObjectStoryId.split('_');
      postUrl = `https://www.facebook.com/${parts[0]}/posts/${parts[1]}`;
    }

    const spend = Number(r.spend) || 0;

    // Parse purchase metrics
    let metaPurchase = 0;
    metaPurchase = getAct('onsite_conversion.purchase');
    if (metaPurchase === 0) metaPurchase = getAct('onsite_app_purchase');
    if (metaPurchase === 0) metaPurchase = getAct('onsite_web_app_purchase');
    if (metaPurchase === 0) metaPurchase = getAct('purchase');

    const websitePurchase = getAct('offsite_conversion.fb_pixel_custom');
    const omniPurchase = getAct('omni_purchase');
    const costPerMetaPurchase = metaPurchase > 0 ? spend / metaPurchase : 0;
    const costPerWebsitePurchase = websitePurchase > 0 ? spend / websitePurchase : 0;

    let metaPurchaseValue = 0;
    metaPurchaseValue = getVal('onsite_conversion.purchase');
    if (metaPurchaseValue === 0) metaPurchaseValue = getVal('onsite_app_purchase');
    if (metaPurchaseValue === 0) metaPurchaseValue = getVal('onsite_web_app_purchase');
    if (metaPurchaseValue === 0) metaPurchaseValue = getVal('purchase');

    const websitePurchaseValue = getVal('offsite_conversion.fb_pixel_custom');
    const omniPurchaseValue = getVal('omni_purchase');

    return {
      id: adId,
      name: r.ad_name || '',
      campaign: r.campaign_name || '',
      adset: r.adset_name || '',
      adset_id: r.adset_id || '',

      impressions: Number(r.impressions) || 0,
      clicks: Number(r.clicks) || 0,
      reach: Number(r.reach) || 0,
      spend: spend,
      frequency: parseFloat(r.frequency) || 0,

      ctr: parseFloat(r.ctr) || 0,
      cpc: parseFloat(r.cpc) || 0,
      cpm: parseFloat(r.cpm) || 0,
      cpp: parseFloat(r.cpp) || 0,

      inline_link_clicks: Number(r.inline_link_clicks) || 0,
      inline_link_click_ctr: parseFloat(r.inline_link_click_ctr) || 0,
      cost_per_inline_link_click: parseFloat(r.cost_per_inline_link_click) || 0,
      unique_clicks: Number(r.unique_clicks) || 0,
      unique_ctr: parseFloat(r.unique_ctr) || 0,
      cost_per_unique_click: parseFloat(r.cost_per_unique_click) || 0,

      inline_post_engagement: Number(r.inline_post_engagement) || 0,
      cost_per_inline_post_engagement: parseFloat(r.cost_per_inline_post_engagement) || 0,

      video_play: videoPlayActions.length > 0 ? Number(videoPlayActions[0].value) || 0 : 0,
      // video_view_3s: Not available as a direct field, use video_30_sec_watched_actions as fallback
      // or get from actions array if available
      video_view_3s: video30sActions.length > 0 ? Number(video30sActions[0].value) || 0 : 0,
      video_view_15s: video15sActions.length > 0 ? Number(video15sActions[0].value) || 0 : getAct('video_view'),
      video_p25_watched: videoP25Actions.length > 0 ? Number(videoP25Actions[0].value) || 0 : 0,
      video_p50_watched: videoP50Actions.length > 0 ? Number(videoP50Actions[0].value) || 0 : 0,
      video_p75_watched: videoP75Actions.length > 0 ? Number(videoP75Actions[0].value) || 0 : 0,
      video_p95_watched: videoP95Actions.length > 0 ? Number(videoP95Actions[0].value) || 0 : 0,
      video_p100_watched: videoP100Actions.length > 0 ? Number(videoP100Actions[0].value) || 0 : 0,
      video_avg_time_watched: videoAvgTimeActions.length > 0 ? Number(videoAvgTimeActions[0].value) || 0 : 0,
      thruplays: videoActions.length > 0 ? Number(videoActions[0].value) || 0 : 0,
      cost_per_thruplay: parseFloat(r.cost_per_thruplay && r.cost_per_thruplay[0] ? r.cost_per_thruplay[0].value : 0) || 0,

      outbound_clicks: Number(r.outbound_clicks && r.outbound_clicks[0] ? r.outbound_clicks[0].value : 0) || 0,
      outbound_clicks_ctr: parseFloat(r.outbound_clicks_ctr && r.outbound_clicks_ctr[0] ? r.outbound_clicks_ctr[0].value : 0) || 0,
      cost_per_outbound_click: parseFloat(r.cost_per_outbound_click && r.cost_per_outbound_click[0] ? r.cost_per_outbound_click[0].value : 0) || 0,
      unique_outbound_clicks: Number(r.unique_outbound_clicks && r.unique_outbound_clicks[0] ? r.unique_outbound_clicks[0].value : 0) || 0,

      link_click: getAct('link_click'),
      post_engagement: getAct('post_engagement'),
      page_engagement: getAct('page_engagement'),
      post_reaction: getAct('post_reaction'),
      post_comment: getAct('post_comment') || getAct('comment'),
      post_share: getAct('post_share') || getAct('share') || getAct('post'),
      post_save: getAct('post_save'),
      photo_view: getAct('photo_view'),
      video_view: getAct('video_view'),

      landing_page_view: getAct('landing_page_view'),
      cost_per_landing_page_view: getCost('landing_page_view'),

      messaging_conversation_started: getAct('onsite_conversion.messaging_conversation_started_7d'),
      cost_per_messaging_conversation_started: getCost('onsite_conversion.messaging_conversation_started_7d'),
      messaging_first_reply: getAct('onsite_conversion.messaging_first_reply'),

      purchase: metaPurchase,
      purchase_website: websitePurchase,
      add_to_cart: getAct('add_to_cart'),
      initiate_checkout: getAct('initiate_checkout'),
      lead: getAct('lead'),
      complete_registration: getAct('complete_registration'),
      add_payment_info: getAct('add_payment_info'),
      add_to_wishlist: getAct('add_to_wishlist'),
      view_content: getAct('view_content'),
      search: getAct('search'),

      purchase_value: metaPurchaseValue,
      purchase_conversion_value: omniPurchaseValue,
      website_purchase_conversion_value: websitePurchaseValue,

      cost_per_purchase: costPerMetaPurchase,
      cost_per_purchase_website: costPerWebsitePurchase,
      cost_per_add_to_cart: getCost('add_to_cart'),
      cost_per_lead: getCost('lead'),

      purchase_roas: spend > 0 ? metaPurchaseValue / spend : 0,
      mobile_app_purchase_roas: spend > 0 ? getVal('mobile_app_purchase') / spend : 0,
      website_purchase_roas: r.website_purchase_roas && r.website_purchase_roas[0] ? parseFloat(r.website_purchase_roas[0].value) : 0,
      omni_purchase_roas: spend > 0 ? omniPurchaseValue / spend : 0,
      roas: spend > 0 ? metaPurchaseValue / spend : 0,

      purchase_1d_click: getConv('onsite_conversion.purchase', '1d_click') || getAct('offsite_conversion.fb_pixel_purchase'),
      purchase_7d_click: getConv('onsite_conversion.purchase', '7d_click') || getAct('offsite_conversion.fb_pixel_purchase'),
      purchase_28d_click: getConv('onsite_conversion.purchase', '28d_click') || getAct('offsite_conversion.fb_pixel_purchase'),
      purchase_1d_view: getConv('onsite_conversion.purchase', '1d_view') || getAct('offsite_conversion.fb_pixel_purchase'),
      purchase_conversion_value_1d_click: getConvVal('onsite_conversion.purchase', '1d_click') || getVal('offsite_conversion.fb_pixel_purchase'),
      purchase_conversion_value_7d_click: getConvVal('onsite_conversion.purchase', '7d_click') || getVal('offsite_conversion.fb_pixel_purchase'),

      quality_ranking: r.quality_ranking || null,
      engagement_rate_ranking: r.engagement_rate_ranking || null,
      conversion_rate_ranking: r.conversion_rate_ranking || null,
      relevance_score: 0,

      delivery_status: null,
      bid_amount: 0,
      budget_remaining: 0,

      custom_event: getAct('custom_event'),
      custom_conversion: getAct('offsite_conversion.custom'),
      app_custom_event: getAct('app_custom_event'),
      offsite_conversion: getAct('offsite_conversion'),

      meta_purchases: metaPurchase,
      meta_purchase_value: metaPurchaseValue,

      effective_object_story_id: effectiveObjectStoryId,
      postUrl: postUrl,
      image_url: imageUrl,

      status: (status && typeof status === 'object' ? status.status : status) || 'UNKNOWN'
    };
  } catch (err) {
    logger.error('parseAdRow error', err);
    return null;
  }
}

/**
 * Parse audience row data from Facebook API response
 * @param {Object} r - Raw audience data from Facebook API
 * @param {String} type - Audience type (demographics, regions, devices, placements)
 * @returns {Object} Parsed audience data
 */
function parseAudienceRow(r, type = 'demographics') {
  const actions = Array.isArray(r.actions) ? r.actions : [];
  const values = Array.isArray(r.action_values) ? r.action_values : [];
  const costPerAction = Array.isArray(r.cost_per_action_type) ? r.cost_per_action_type : [];

  function getAct(t) {
    const found = actions.find(x => x.action_type === t);
    return parseFloat(found ? found.value : 0);
  }

  function getVal(t) {
    const found = values.find(x => x.action_type === t);
    return parseFloat(found ? found.value : 0);
  }

  function getCost(t) {
    const found = costPerAction.find(x => x.action_type === t);
    return parseFloat(found ? found.value : 0);
  }

  const spend = Number(r.spend) || 0;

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

  const result = {
    spend: spend,
    impressions: Number(r.impressions) || 0,
    clicks: Number(r.clicks) || 0,
    reach: Number(r.reach) || 0,
    frequency: parseFloat(r.frequency) || 0,
    ctr: parseFloat(r.ctr) || 0,
    cpc: parseFloat(r.cpc) || 0,
    cpm: parseFloat(r.cpm) || 0,
    cpp: parseFloat(r.cpp) || 0,

    inline_link_clicks: Number(r.inline_link_clicks) || 0,
    inline_link_click_ctr: parseFloat(r.inline_link_click_ctr) || 0,
    cost_per_inline_link_click: parseFloat(r.cost_per_inline_link_click) || 0,
    unique_clicks: Number(r.unique_clicks) || 0,
    unique_ctr: parseFloat(r.unique_ctr) || 0,
    cost_per_unique_click: parseFloat(r.cost_per_unique_click) || 0,
    outbound_clicks: Number(r.outbound_clicks && r.outbound_clicks[0] ? r.outbound_clicks[0].value : 0) || 0,
    outbound_clicks_ctr: parseFloat(r.outbound_clicks_ctr && r.outbound_clicks_ctr[0] ? r.outbound_clicks_ctr[0].value : 0) || 0,
    cost_per_outbound_click: parseFloat(r.cost_per_outbound_click && r.cost_per_outbound_click[0] ? r.cost_per_outbound_click[0].value : 0) || 0,

    inline_post_engagement: Number(r.inline_post_engagement) || 0,
    cost_per_inline_post_engagement: parseFloat(r.cost_per_inline_post_engagement) || 0,

    purchase: metaPurchase,
    purchase_value: metaPurchaseValue,
    cost_per_purchase: metaPurchase > 0 ? spend / metaPurchase : 0,
    roas: spend > 0 ? metaPurchaseValue / spend : 0,

    add_to_cart: getAct('add_to_cart'),
    cost_per_add_to_cart: getCost('add_to_cart'),
    initiate_checkout: getAct('initiate_checkout'),
    lead: getAct('lead'),
    cost_per_lead: getCost('lead'),
    complete_registration: getAct('complete_registration'),
    add_payment_info: getAct('add_payment_info'),
    add_to_wishlist: getAct('add_to_wishlist'),
    view_content: getAct('view_content'),
    search: getAct('search'),

    link_click: getAct('link_click'),
    photo_view: getAct('photo_view'),
    landing_page_view: getAct('landing_page_view'),
    cost_per_landing_page_view: getCost('landing_page_view'),

    post_engagement: getAct('post_engagement'),
    page_engagement: getAct('page_engagement'),
    post_reaction: getAct('post_reaction'),
    post_comment: getAct('comment'),
    post_share: getAct('post'),
    post_save: getAct('post_save'),

    messaging_conversation_started: getAct('onsite_conversion.messaging_conversation_started_7d'),
    cost_per_messaging_conversation_started: getCost('onsite_conversion.messaging_conversation_started_7d'),
    messaging_first_reply: getAct('onsite_conversion.messaging_first_reply')
  };

  // Add type-specific fields
  if (type === 'demographics' || type === 'age_gender') {
    result.age = r.age || '-';
    result.gender = r.gender || '-';
  } else if (type === 'regions') {
    result.region = r.region || '-';
  } else if (type === 'devices') {
    result.device = r.device_platform || r.device || '-';
  } else if (type === 'placements') {
    result.publisher = r.publisher_platform || r.publisher || '-';
    result.position = r.platform_position || r.position || '-';
  }

  return result;
}

/**
 * Calculate totals from ads array
 * @param {Array} ads - Array of parsed ad objects
 * @returns {Object} Totals object
 */
function sumTotals(ads) {
  if (!ads || !ads.length) return {};

  function sum(field) {
    return ads.reduce((total, ad) => {
      return total + (parseFloat(ad[field]) || 0);
    }, 0);
  }

  function avg(field) {
    const validValues = ads.filter(ad => {
      return ad[field] != null && ad[field] !== 0;
    });
    if (validValues.length === 0) return 0;
    const total = validValues.reduce((sum, ad) => {
      return sum + parseFloat(ad[field]);
    }, 0);
    return total / validValues.length;
  }

  const totalSpend = sum('spend');
  const totalMetaPurchaseValue = sum('purchase_value');
  const totalWebsitePurchaseValue = sum('website_purchase_conversion_value');
  const totalMetaPurchases = sum('purchase');
  const totalWebsitePurchases = sum('purchase_website');

  return {
    spend: totalSpend,
    clicks: sum('clicks'),
    impressions: sum('impressions'),
    reach: sum('reach'),
    frequency: avg('frequency'),
    ctr: avg('ctr'),
    cpc: avg('cpc'),
    cpm: avg('cpm'),
    cpp: avg('cpp'),
    inline_link_clicks: sum('inline_link_clicks'),
    inline_link_click_ctr: avg('inline_link_click_ctr'),
    cost_per_inline_link_click: avg('cost_per_inline_link_click'),
    unique_clicks: sum('unique_clicks'),
    unique_ctr: avg('unique_ctr'),
    cost_per_unique_click: avg('cost_per_unique_click'),
    inline_post_engagement: sum('inline_post_engagement'),
    cost_per_inline_post_engagement: avg('cost_per_inline_post_engagement'),
    video_play: sum('video_play'),
    video_view_3s: sum('video_view_3s'),
    video_view_15s: sum('video_view_15s'),
    video_p25_watched: sum('video_p25_watched'),
    video_p50_watched: sum('video_p50_watched'),
    video_p75_watched: sum('video_p75_watched'),
    video_p95_watched: sum('video_p95_watched'),
    video_p100_watched: sum('video_p100_watched'),
    video_avg_time_watched: avg('video_avg_time_watched'),
    thruplays: sum('thruplays'),
    cost_per_thruplay: avg('cost_per_thruplay'),
    outbound_clicks: sum('outbound_clicks'),
    outbound_clicks_ctr: avg('outbound_clicks_ctr'),
    cost_per_outbound_click: avg('cost_per_outbound_click'),
    unique_outbound_clicks: sum('unique_outbound_clicks'),
    link_click: sum('link_click'),
    post_engagement: sum('post_engagement'),
    page_engagement: sum('page_engagement'),
    post_reaction: sum('post_reaction'),
    post_comment: sum('post_comment'),
    post_share: sum('post_share'),
    post_save: sum('post_save'),
    photo_view: sum('photo_view'),
    video_view: sum('video_view'),
    landing_page_view: sum('landing_page_view'),
    cost_per_landing_page_view: avg('cost_per_landing_page_view'),
    messaging_conversation_started: sum('messaging_conversation_started'),
    cost_per_messaging_conversation_started: avg('cost_per_messaging_conversation_started'),
    messaging_first_reply: sum('messaging_first_reply'),
    purchase: totalMetaPurchases,
    purchase_website: totalWebsitePurchases,
    add_to_cart: sum('add_to_cart'),
    initiate_checkout: sum('initiate_checkout'),
    lead: sum('lead'),
    complete_registration: sum('complete_registration'),
    add_payment_info: sum('add_payment_info'),
    add_to_wishlist: sum('add_to_wishlist'),
    view_content: sum('view_content'),
    search: sum('search'),
    purchase_value: totalMetaPurchaseValue,
    purchase_conversion_value: sum('purchase_conversion_value'),
    website_purchase_conversion_value: totalWebsitePurchaseValue,
    cost_per_purchase: totalMetaPurchases > 0 ? totalSpend / totalMetaPurchases : 0,
    cost_per_purchase_website: totalWebsitePurchases > 0 ? totalSpend / totalWebsitePurchases : 0,
    cost_per_add_to_cart: avg('cost_per_add_to_cart'),
    cost_per_lead: avg('cost_per_lead'),
    purchase_roas: totalSpend > 0 ? totalMetaPurchaseValue / totalSpend : 0,
    mobile_app_purchase_roas: avg('mobile_app_purchase_roas'),
    website_purchase_roas: totalSpend > 0 ? totalWebsitePurchaseValue / totalSpend : 0,
    omni_purchase_roas: avg('omni_purchase_roas'),
    roas: totalSpend > 0 ? totalMetaPurchaseValue / totalSpend : 0,
    purchase_1d_click: sum('purchase_1d_click'),
    purchase_7d_click: sum('purchase_7d_click'),
    purchase_28d_click: sum('purchase_28d_click'),
    purchase_1d_view: sum('purchase_1d_view'),
    purchase_conversion_value_1d_click: sum('purchase_conversion_value_1d_click'),
    purchase_conversion_value_7d_click: sum('purchase_conversion_value_7d_click'),
    quality_ranking: null,
    engagement_rate_ranking: null,
    conversion_rate_ranking: null,
    relevance_score: 0,
    delivery_status: null,
    bid_amount: 0,
    budget_remaining: 0,
    custom_event: sum('custom_event'),
    custom_conversion: sum('custom_conversion'),
    app_custom_event: sum('app_custom_event'),
    offsite_conversion: sum('offsite_conversion'),
    meta_purchases: totalMetaPurchases,
    meta_purchase_value: totalMetaPurchaseValue
  };
}

module.exports = {
  parseAdRow,
  parseAudienceRow,
  sumTotals
};

