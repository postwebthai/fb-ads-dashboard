/***********************
 * CONFIG
 ***********************/
var CONFIG = {
  GRAPH_VERSION: "v22.0",
  ACCESS_TOKEN: "EAAIZA4fLra7cBPlO0xLkTtvNDWmuymFxxxSQ0gsr75T8mgGcaAkLy8DZASF0VdPmZAIiZA0W9s3kWYkvbmQ9ZA7bC2yLkSF7WbZAp03EGhJRCe1Itmb4DDYPCFbXoXqncNt2nHRayq6vvjlqdwzQfr0hqLaBJoX0lj2SehsLARqiD0NunEi61BNCZBibZBiZA3Jq0ZBYUmCSjO8Q1AlLwVutnGzWzq",
  AD_ACCOUNT_ID: "3110515425831248",
  CACHE_TIME: 1, // ⏰ 5 นาที (300 วินาที)
  LIMIT: 500
};


/***********************
 * MAIN ENTRY
 ***********************/
function doGet() {
  var template = HtmlService.createHtmlOutputFromFile("index")
    .setTitle("Facebook Ads Dashboard")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  
  var html = template.getContent();
  html = html.replace('</head>', '<meta http-equiv="cache-control" content="no-cache"><meta http-equiv="expires" content="0"><meta http-equiv="pragma" content="no-cache"></head>');
  
  return HtmlService.createHtmlOutput(html)
    .setTitle("Facebook Ads Dashboard")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/***********************
 * CACHE HELPERS
 ***********************/
function getCacheKey(preset, since, until) {
  return "fb_ads_" + CONFIG.AD_ACCOUNT_ID + "_" + preset + "_" + since + "_" + until;
}

function getFromCache(key) {
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get(key);
    
    if (cached) {
      Logger.log("✅ พบข้อมูลใน Cache: " + key);
      return JSON.parse(cached);
    }
    
    Logger.log("⚠️ ไม่มีข้อมูลใน Cache: " + key);
    return null;
  } catch (e) {
    Logger.log("❌ Cache read error: " + e);
    return null;
  }
}

function saveToCache(key, data, expirationInSeconds) {
  try {
    var cache = CacheService.getScriptCache();
    var dataString = JSON.stringify(data);
    
    // ตรวจสอบขนาดข้อมูล (Cache ของ Google มีขีดจำกัด 100KB)
    if (dataString.length > 100000) {
      Logger.log("⚠️ ข้อมูลใหญ่เกินไป (" + Math.round(dataString.length/1000) + "KB) - ไม่เก็บ Cache");
      return false;
    }
    
    cache.put(key, dataString, expirationInSeconds || CONFIG.CACHE_TIME);
    Logger.log("💾 บันทึกข้อมูลลง Cache: " + key + " (" + Math.round(dataString.length/1000) + "KB)");
    return true;
  } catch (e) {
    Logger.log("❌ Cache write error: " + e);
    return false;
  }
}

function clearAllCache() {
  try {
    var cache = CacheService.getScriptCache();
    cache.removeAll(cache.getKeys());
    Logger.log("🗑️ ล้าง Cache ทั้งหมดแล้ว");
    return true;
  } catch (e) {
    Logger.log("❌ Clear cache error: " + e);
    return false;
  }
}

/***********************
 * GET REPORT (WITH CACHE)
 ***********************/
function getFacebookAdsReport(preset, since, until, noCache) {
  preset = preset || "last_7d";
  since = since || "";
  until = until || "";
  noCache = noCache || false;
  
  Logger.log("🚀 เริ่ม getFacebookAdsReport()");
  Logger.log("   📋 Parameters: preset=" + preset + ", since=" + since + ", until=" + until + ", noCache=" + noCache);

  var range = computeRange(preset, since, until);
  var sinceDate = range.sinceDate;
  var untilDate = range.untilDate;

  // ✅ สร้าง Cache Key
  var cacheKey = getCacheKey(preset, sinceDate, untilDate);
  
  // ✅ ถ้าไม่บังคับ refresh ให้ลองดึงจาก Cache ก่อน
  if (!noCache) {
    var cachedData = getFromCache(cacheKey);
    if (cachedData) {
      Logger.log("⚡ ใช้ข้อมูลจาก Cache (เร็ว 10 เท่า!)");
      return cachedData;
    }
  } else {
    Logger.log("🔄 ถูกบังคับให้ Refresh (ข้าม Cache)");
  }

  // ❌ ไม่มีใน Cache หรือบังคับ refresh → ดึงข้อมูลใหม่
  Logger.log("🌐 ดึงข้อมูลใหม่จาก Facebook API...");

  var insights = fetchInsights({ since: sinceDate, until: untilDate });
  var adIds = insights.map(function(r) { return r.ad_id; }).filter(Boolean);
  
  // Map Ad ID to AdSet ID
  var adToAdsetMap = {};
  var adsetIds = [];
  insights.forEach(function(r) {
    if (r.adset_id && r.ad_id) {
      adToAdsetMap[r.ad_id] = r.adset_id;
      if (adsetIds.indexOf(r.adset_id) === -1) {
        adsetIds.push(r.adset_id);
      }
    }
  });

  Logger.log("📸 กำลังดึง Post ID สำหรับ " + adIds.length + " โฆษณา...");
  var creativeMap = fetchCreativesSimple(adIds);
  Logger.log("✅ Creative map ขนาด: " + Object.keys(creativeMap).length);

  Logger.log("📊 กำลังดึงสถานะโฆษณา...");
  var statusMap = fetchAdStatuses(adIds);
  Logger.log("✅ Status map ขนาด: " + Object.keys(statusMap).length);

  Logger.log("🎯 กำลังดึง Detailed Targeting สำหรับ " + adsetIds.length + " AdSets...");
  var targetingMap = fetchTargetingData(adsetIds);
  Logger.log("✅ Targeting map ขนาด: " + Object.keys(targetingMap).length);

  var ads = insights.map(function(r) { 
    var adRow = parseAdRow(r, creativeMap[r.ad_id], statusMap[r.ad_id]);
    if (adRow && r.adset_id) {
      adRow.adset_id = r.adset_id;
    }
    return adRow;
  }).filter(Boolean);
  
  var total = sumTotals(ads);
  var audience = fetchAudience(sinceDate, untilDate);
  
  // Process Detailed Targeting
  var detailedTargeting = processDetailedTargeting(ads, targetingMap, insights);
  if (audience) {
    audience.detailed_targeting = detailedTargeting;
  }

  var result = { 
    ads: ads, 
    total: total, 
    audience: audience, 
    since: sinceDate, 
    until: untilDate,
    cached_at: new Date().toISOString(),
    cache_duration: CONFIG.CACHE_TIME
  };

  // ✅ บันทึกลง Cache
  saveToCache(cacheKey, result, CONFIG.CACHE_TIME);

  Logger.log("✅ สำเร็จ รวมทั้งหมด " + ads.length + " ads");
  return result;
}

/***********************
 * COMPUTE RANGE
 ***********************/
function computeRange(preset, since, until) {
  var tz = "Asia/Bangkok";
  var now = new Date();
  var today = new Date(Utilities.formatDate(now, tz, "yyyy-MM-dd") + "T00:00:00");
  
  var untilDate = until;
  var sinceDate = since;

  if (!since && !until) {
    var d = new Date(today);
    
    switch (preset) {
      case "today": 
        sinceDate = Utilities.formatDate(today, tz, "yyyy-MM-dd");
        untilDate = Utilities.formatDate(today, tz, "yyyy-MM-dd");
        break;
        
      case "yesterday": 
        d.setDate(today.getDate() - 1);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        untilDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        break;
        
      case "last_7d": 
        d.setDate(today.getDate() - 7);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        var yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);
        untilDate = Utilities.formatDate(yesterday, tz, "yyyy-MM-dd");
        break;
        
      case "last_14d": 
        d.setDate(today.getDate() - 14);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        var yesterday14 = new Date(today);
        yesterday14.setDate(today.getDate() - 1);
        untilDate = Utilities.formatDate(yesterday14, tz, "yyyy-MM-dd");
        break;
        
      case "last_30d": 
        d.setDate(today.getDate() - 30);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        var yesterday30 = new Date(today);
        yesterday30.setDate(today.getDate() - 1);
        untilDate = Utilities.formatDate(yesterday30, tz, "yyyy-MM-dd");
        break;
        
      case "this_month": 
        d.setDate(1);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        var yesterdayMonth = new Date(today);
        yesterdayMonth.setDate(today.getDate() - 1);
        untilDate = Utilities.formatDate(yesterdayMonth, tz, "yyyy-MM-dd");
        break;
        
      case "last_month": 
        d.setMonth(today.getMonth() - 1);
        d.setDate(1);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        var lastDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 0);
        untilDate = Utilities.formatDate(lastDayOfMonth, tz, "yyyy-MM-dd");
        break;
        
      case "lifetime": 
        d.setFullYear(2020, 0, 1);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        var yesterdayLife = new Date(today);
        yesterdayLife.setDate(today.getDate() - 1);
        untilDate = Utilities.formatDate(yesterdayLife, tz, "yyyy-MM-dd");
        break;
        
      default:
        d.setDate(today.getDate() - 7);
        sinceDate = Utilities.formatDate(d, tz, "yyyy-MM-dd");
        var yesterdayDef = new Date(today);
        yesterdayDef.setDate(today.getDate() - 1);
        untilDate = Utilities.formatDate(yesterdayDef, tz, "yyyy-MM-dd");
    }
  } else {
    if (!untilDate) {
      untilDate = Utilities.formatDate(today, tz, "yyyy-MM-dd");
    }
  }

  Logger.log("📅 [" + preset + "] Date Range: " + sinceDate + " to " + untilDate);
  return { sinceDate: sinceDate, untilDate: untilDate };
}

/***********************
 * FETCH INSIGHTS
 ***********************/
function fetchInsights(timeRange) {
  var url =
    "https://graph.facebook.com/" + CONFIG.GRAPH_VERSION + "/act_" + CONFIG.AD_ACCOUNT_ID + "/insights" +
    "?level=ad&limit=" + CONFIG.LIMIT +
    "&fields=ad_id,ad_name,campaign_name,adset_name,adset_id," +
    "spend,impressions,clicks,reach,frequency," +
    "ctr,cpc,cpm,cpp," +
    "inline_link_clicks,inline_link_click_ctr," +
    "cost_per_inline_link_click," +
    "unique_clicks,unique_ctr,cost_per_unique_click," +
    "inline_post_engagement,cost_per_inline_post_engagement," +
    "video_thruplay_watched_actions,cost_per_thruplay," +
    "video_play_actions,video_30_sec_watched_actions," +
    "video_p25_watched_actions,video_p50_watched_actions," +
    "video_p75_watched_actions,video_p95_watched_actions,video_p100_watched_actions," +
    "video_avg_time_watched_actions," +
    "actions,action_values,cost_per_action_type," +
    "conversions,conversion_values,cost_per_conversion," +
    "website_purchase_roas," +
    "quality_ranking,engagement_rate_ranking,conversion_rate_ranking," +
    "outbound_clicks,outbound_clicks_ctr,cost_per_outbound_click," +
    "unique_outbound_clicks,unique_outbound_clicks_ctr,cost_per_unique_outbound_click" +
    "&time_range=" + encodeURIComponent(JSON.stringify(timeRange)) +
    "&access_token=" + CONFIG.ACCESS_TOKEN;

  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  var json = JSON.parse(res.getContentText());

  if (!json.data) {
    Logger.log("⚠️ ไม่มีข้อมูล insights จาก Facebook");
    return [];
  }

  Logger.log("✅ ดึง insights ได้ " + json.data.length + " รายการ");
  return json.data || [];
}

/***********************
 * FETCH AD STATUSES
 ***********************/
function fetchAdStatuses(adIds) {
  if (!adIds || !adIds.length) return {};
  
  var ACCESS_TOKEN = CONFIG.ACCESS_TOKEN;
  var GRAPH_VERSION = CONFIG.GRAPH_VERSION;
  var result = {};
  
  // Facebook API limit is 50 IDs per request
  var batchSize = 50;
  for (var i = 0; i < adIds.length; i += batchSize) {
    var batch = adIds.slice(i, i + batchSize);
    var idsString = batch.join(',');
    
    try {
      var url = "https://graph.facebook.com/" + GRAPH_VERSION + 
        "?ids=" + encodeURIComponent(idsString) +
        "&fields=effective_status,status" +
        "&access_token=" + ACCESS_TOKEN;
      
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      
      if (res.getResponseCode() === 200) {
        var json = JSON.parse(res.getContentText());
        
        for (var adId in json) {
          if (json[adId] && json[adId].effective_status) {
            result[adId] = json[adId].effective_status;
          } else if (json[adId] && json[adId].status) {
            result[adId] = json[adId].status;
          } else {
            result[adId] = "UNKNOWN";
          }
        }
      } else {
        Logger.log("⚠️ ไม่สามารถดึงสถานะโฆษณาได้ (batch " + (i/batchSize + 1) + ")");
      }
    } catch (err) {
      Logger.log("❌ Error fetching ad statuses: " + err);
    }
  }
  
  return result;
}

/***********************
 * FETCH TARGETING DATA
 ***********************/
function fetchTargetingData(adsetIds) {
  if (!adsetIds || !adsetIds.length) return {};
  
  var ACCESS_TOKEN = CONFIG.ACCESS_TOKEN;
  var GRAPH_VERSION = CONFIG.GRAPH_VERSION;
  var result = {};
  
  // Facebook API limit is 50 IDs per request
  var batchSize = 50;
  for (var i = 0; i < adsetIds.length; i += batchSize) {
    var batch = adsetIds.slice(i, i + batchSize);
    var idsString = batch.join(',');
    
    try {
      var url = "https://graph.facebook.com/" + GRAPH_VERSION + 
        "?ids=" + encodeURIComponent(idsString) +
        "&fields=targeting" +
        "&access_token=" + ACCESS_TOKEN;
      
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      
      if (res.getResponseCode() === 200) {
        var json = JSON.parse(res.getContentText());
        
        for (var adsetId in json) {
          if (json[adsetId] && json[adsetId].targeting) {
            result[adsetId] = json[adsetId].targeting;
          }
        }
      } else {
        Logger.log("⚠️ ไม่สามารถดึง targeting ได้ (batch " + (i/batchSize + 1) + ")");
      }
    } catch (err) {
      Logger.log("❌ Error fetching targeting: " + err);
    }
  }
  
  return result;
}

/***********************
 * PROCESS DETAILED TARGETING
 ***********************/
function processDetailedTargeting(ads, targetingMap, insights) {
  var result = {
    interests: {},
    behaviors: {},
    demographics: {},
    custom_audiences: {},
    lookalike_audiences: {}
  };
  
  // Safety checks
  if (!ads || !Array.isArray(ads)) return result;
  if (!insights || !Array.isArray(insights)) return result;
  if (!targetingMap || typeof targetingMap !== 'object') return result;
  
  // Create map from ad_id to metrics
  var adMetricsMap = {};
  insights.forEach(function(r) {
    if (r.ad_id) {
      adMetricsMap[r.ad_id] = {
        reach: Number(r.reach) || 0,
        impressions: Number(r.impressions) || 0,
        spend: Number(r.spend) || 0,
        clicks: Number(r.clicks) || 0,
        frequency: parseFloat(r.frequency) || 0,
        ctr: parseFloat(r.ctr) || 0,
        cpc: parseFloat(r.cpc) || 0,
        cpm: parseFloat(r.cpm) || 0,
        cpp: parseFloat(r.cpp) || 0
      };
      
      // Parse actions for more metrics
      var actions = Array.isArray(r.actions) ? r.actions : [];
      var values = Array.isArray(r.action_values) ? r.action_values : [];
      
      function getAct(t) {
        var found = actions.filter(function(x) { return x.action_type === t; })[0];
        return parseFloat(found ? found.value : 0);
      }
      
      function getVal(t) {
        var found = values.filter(function(x) { return x.action_type === t; })[0];
        return parseFloat(found ? found.value : 0);
      }
      
      var metaPurchase = 0;
      metaPurchase = getAct("onsite_conversion.purchase");
      if (metaPurchase === 0) metaPurchase = getAct("onsite_app_purchase");
      if (metaPurchase === 0) metaPurchase = getAct("onsite_web_app_purchase");
      if (metaPurchase === 0) metaPurchase = getAct("purchase");
      
      var metaPurchaseValue = 0;
      metaPurchaseValue = getVal("onsite_conversion.purchase");
      if (metaPurchaseValue === 0) metaPurchaseValue = getVal("onsite_app_purchase");
      if (metaPurchaseValue === 0) metaPurchaseValue = getVal("onsite_web_app_purchase");
      if (metaPurchaseValue === 0) metaPurchaseValue = getVal("purchase");
      
      adMetricsMap[r.ad_id].purchase = metaPurchase;
      adMetricsMap[r.ad_id].purchase_value = metaPurchaseValue;
      adMetricsMap[r.ad_id].cost_per_purchase = metaPurchase > 0 ? (Number(r.spend) || 0) / metaPurchase : 0;
      adMetricsMap[r.ad_id].roas = (Number(r.spend) || 0) > 0 ? metaPurchaseValue / (Number(r.spend) || 0) : 0;
      
      // Add more metrics from actions
      adMetricsMap[r.ad_id].inline_link_clicks = Number(r.inline_link_clicks) || 0;
      adMetricsMap[r.ad_id].unique_clicks = Number(r.unique_clicks) || 0;
      adMetricsMap[r.ad_id].inline_post_engagement = Number(r.inline_post_engagement) || 0;
      adMetricsMap[r.ad_id].add_to_cart = getAct("add_to_cart");
      adMetricsMap[r.ad_id].lead = getAct("lead");
      adMetricsMap[r.ad_id].view_content = getAct("view_content");
      adMetricsMap[r.ad_id].link_click = getAct("link_click");
      adMetricsMap[r.ad_id].landing_page_view = getAct("landing_page_view");
      adMetricsMap[r.ad_id].post_engagement = getAct("post_engagement");
      adMetricsMap[r.ad_id].messaging_conversation_started = getAct("onsite_conversion.messaging_conversation_started_7d");
    }
  });
  
  // Process each ad
  if (ads && Array.isArray(ads)) {
    ads.forEach(function(ad) {
      if (!ad || !ad.adset_id || !targetingMap[ad.adset_id]) return;
    
      var targeting = targetingMap[ad.adset_id];
      var adId = ad.id; // parseAdRow returns 'id' field
      var metrics = adMetricsMap[adId] || {};
      
      // Process Interests - check multiple locations
      var interestsToProcess = [];
      if (targeting.interests && Array.isArray(targeting.interests)) {
        interestsToProcess = interestsToProcess.concat(targeting.interests);
        Logger.log("Found " + String(targeting.interests.length) + " interests in targeting.interests");
      }
      if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
        targeting.flexible_spec.forEach(function(spec) {
          if (spec.interests && Array.isArray(spec.interests)) {
            interestsToProcess = interestsToProcess.concat(spec.interests);
            Logger.log("Found " + String(spec.interests.length) + " interests in flexible_spec");
          }
        });
      }
      
      if (interestsToProcess.length > 0) {
        Logger.log("Processing " + interestsToProcess.length + " interests for ad " + adId);
      }
      
      interestsToProcess.forEach(function(interest) {
        var key = interest.id || interest.name || 'Unknown';
        var name = interest.name || interest.id || 'Unknown';
        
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
    
    // Process Behaviors - check multiple locations
    var behaviorsToProcess = [];
    if (targeting.behaviors && Array.isArray(targeting.behaviors)) {
      behaviorsToProcess = behaviorsToProcess.concat(targeting.behaviors);
      Logger.log("Found " + targeting.behaviors.length + " behaviors in targeting.behaviors");
    }
    if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
      targeting.flexible_spec.forEach(function(spec) {
        if (spec.behaviors && Array.isArray(spec.behaviors)) {
          behaviorsToProcess = behaviorsToProcess.concat(spec.behaviors);
          Logger.log("Found " + spec.behaviors.length + " behaviors in flexible_spec");
        }
      });
    }
    
    if (behaviorsToProcess.length > 0) {
      Logger.log("Processing " + behaviorsToProcess.length + " behaviors for ad " + adId);
    }
    
    behaviorsToProcess.forEach(function(behavior) {
      var key = behavior.id || behavior.name || 'Unknown';
      var name = behavior.name || behavior.id || 'Unknown';
      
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
    
    // Process Demographics (age, gender, cities, etc.)
    if (targeting.age_min && targeting.age_max) {
      var ageKey = targeting.age_min + '-' + targeting.age_max;
      if (!result.demographics[ageKey]) {
        result.demographics[ageKey] = {
          name: 'Age ' + targeting.age_min + '-' + targeting.age_max,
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
      
      result.demographics[ageKey].reach += metrics.reach || 0;
      result.demographics[ageKey].impressions += metrics.impressions || 0;
      result.demographics[ageKey].spend += metrics.spend || 0;
      result.demographics[ageKey].clicks += metrics.clicks || 0;
      result.demographics[ageKey].frequency += metrics.frequency || 0;
      result.demographics[ageKey].inline_link_clicks += metrics.inline_link_clicks || 0;
      result.demographics[ageKey].unique_clicks += metrics.unique_clicks || 0;
      result.demographics[ageKey].inline_post_engagement += metrics.inline_post_engagement || 0;
      result.demographics[ageKey].purchase += metrics.purchase || 0;
      result.demographics[ageKey].purchase_value += metrics.purchase_value || 0;
      result.demographics[ageKey].add_to_cart += metrics.add_to_cart || 0;
      result.demographics[ageKey].lead += metrics.lead || 0;
      result.demographics[ageKey].view_content += metrics.view_content || 0;
      result.demographics[ageKey].link_click += metrics.link_click || 0;
      result.demographics[ageKey].landing_page_view += metrics.landing_page_view || 0;
      result.demographics[ageKey].post_engagement += metrics.post_engagement || 0;
      result.demographics[ageKey].messaging_conversation_started += metrics.messaging_conversation_started || 0;
      result.demographics[ageKey].ad_count += 1;
    }
    
    if (targeting.genders && Array.isArray(targeting.genders)) {
      targeting.genders.forEach(function(gender) {
        var key = 'gender_' + gender;
        if (!result.demographics[key]) {
          result.demographics[key] = {
            name: 'Gender: ' + (gender === 1 ? 'Female' : gender === 2 ? 'Male' : 'All'),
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
        
        result.demographics[key].reach += metrics.reach || 0;
        result.demographics[key].impressions += metrics.impressions || 0;
        result.demographics[key].spend += metrics.spend || 0;
        result.demographics[key].clicks += metrics.clicks || 0;
        result.demographics[key].frequency += metrics.frequency || 0;
        result.demographics[key].inline_link_clicks += metrics.inline_link_clicks || 0;
        result.demographics[key].unique_clicks += metrics.unique_clicks || 0;
        result.demographics[key].inline_post_engagement += metrics.inline_post_engagement || 0;
        result.demographics[key].purchase += metrics.purchase || 0;
        result.demographics[key].purchase_value += metrics.purchase_value || 0;
        result.demographics[key].add_to_cart += metrics.add_to_cart || 0;
        result.demographics[key].lead += metrics.lead || 0;
        result.demographics[key].view_content += metrics.view_content || 0;
        result.demographics[key].link_click += metrics.link_click || 0;
        result.demographics[key].landing_page_view += metrics.landing_page_view || 0;
        result.demographics[key].post_engagement += metrics.post_engagement || 0;
        result.demographics[key].messaging_conversation_started += metrics.messaging_conversation_started || 0;
        result.demographics[key].ad_count += 1;
      });
    }
    
    if (targeting.geo_locations && targeting.geo_locations.cities && Array.isArray(targeting.geo_locations.cities)) {
      targeting.geo_locations.cities.forEach(function(city) {
        var key = 'city_' + (city.key || city.name || 'Unknown');
        var name = city.name || city.key || 'Unknown';
        
        if (!result.demographics[key]) {
          result.demographics[key] = {
            name: 'City: ' + name,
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
        
        result.demographics[key].reach += metrics.reach || 0;
        result.demographics[key].impressions += metrics.impressions || 0;
        result.demographics[key].spend += metrics.spend || 0;
        result.demographics[key].clicks += metrics.clicks || 0;
        result.demographics[key].frequency += metrics.frequency || 0;
        result.demographics[key].inline_link_clicks += metrics.inline_link_clicks || 0;
        result.demographics[key].unique_clicks += metrics.unique_clicks || 0;
        result.demographics[key].inline_post_engagement += metrics.inline_post_engagement || 0;
        result.demographics[key].purchase += metrics.purchase || 0;
        result.demographics[key].purchase_value += metrics.purchase_value || 0;
        result.demographics[key].add_to_cart += metrics.add_to_cart || 0;
        result.demographics[key].lead += metrics.lead || 0;
        result.demographics[key].view_content += metrics.view_content || 0;
        result.demographics[key].link_click += metrics.link_click || 0;
        result.demographics[key].landing_page_view += metrics.landing_page_view || 0;
        result.demographics[key].post_engagement += metrics.post_engagement || 0;
        result.demographics[key].messaging_conversation_started += metrics.messaging_conversation_started || 0;
        result.demographics[key].ad_count += 1;
      });
    }
    
    // Process Custom Audiences - check multiple locations
    var customAudiencesToProcess = [];
    if (targeting.custom_audiences && Array.isArray(targeting.custom_audiences)) {
      customAudiencesToProcess = customAudiencesToProcess.concat(targeting.custom_audiences);
      Logger.log("Found " + targeting.custom_audiences.length + " custom audiences in targeting.custom_audiences");
    }
    if (targeting.audiences && Array.isArray(targeting.audiences)) {
      customAudiencesToProcess = customAudiencesToProcess.concat(targeting.audiences);
      Logger.log("Found " + targeting.audiences.length + " audiences in targeting.audiences");
    }
    if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
      targeting.flexible_spec.forEach(function(spec) {
        if (spec.custom_audiences && Array.isArray(spec.custom_audiences)) {
          customAudiencesToProcess = customAudiencesToProcess.concat(spec.custom_audiences);
          Logger.log("Found " + spec.custom_audiences.length + " custom audiences in flexible_spec");
        }
        if (spec.audiences && Array.isArray(spec.audiences)) {
          customAudiencesToProcess = customAudiencesToProcess.concat(spec.audiences);
          Logger.log("Found " + spec.audiences.length + " audiences in flexible_spec");
        }
      });
    }
    
    if (customAudiencesToProcess.length > 0) {
      Logger.log("Processing " + customAudiencesToProcess.length + " custom audiences for ad " + adId);
    }
    
    customAudiencesToProcess.forEach(function(audience) {
      // Aggregate by audience ID (same audience can be used in multiple adsets)
      var audienceId = audience.id || 'unknown';
      var audienceName = audience.name || ('Custom Audience ' + audienceId);
      var key = 'custom_' + audienceId;
      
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
    
    // Process Lookalike Audiences - check multiple locations
    var lookalikeToProcess = [];
    if (targeting.flexible_spec && Array.isArray(targeting.flexible_spec)) {
      targeting.flexible_spec.forEach(function(spec) {
        if (spec.lookalike_spec && Array.isArray(spec.lookalike_spec)) {
          lookalikeToProcess = lookalikeToProcess.concat(spec.lookalike_spec);
          Logger.log("Found " + spec.lookalike_spec.length + " lookalike specs in flexible_spec");
        }
      });
    }
    // Also check direct lookalike_spec
    if (targeting.lookalike_spec && Array.isArray(targeting.lookalike_spec)) {
      lookalikeToProcess = lookalikeToProcess.concat(targeting.lookalike_spec);
      Logger.log("Found " + targeting.lookalike_spec.length + " lookalike specs in targeting.lookalike_spec");
    }
    
    if (lookalikeToProcess.length > 0) {
      Logger.log("Processing " + lookalikeToProcess.length + " lookalike audiences for ad " + adId);
    }
    
    lookalikeToProcess.forEach(function(lookalike) {
      var ratio = lookalike.ratio || 1;
      var key = 'lookalike_' + ratio;
      
      if (!result.lookalike_audiences[key]) {
        result.lookalike_audiences[key] = {
          name: 'Lookalike ' + ratio + '%',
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
  }
  
  // Calculate averages and final metrics
  ['interests', 'behaviors', 'demographics', 'custom_audiences', 'lookalike_audiences'].forEach(function(type) {
    for (var key in result[type]) {
      var item = result[type][key];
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
  
  // Log summary
  Logger.log("📊 Detailed Targeting Summary:");
  Logger.log("   Interests: " + result.interests.length + " items");
  Logger.log("   Behaviors: " + result.behaviors.length + " items");
  Logger.log("   Demographics: " + result.demographics.length + " items");
  Logger.log("   Custom Audiences: " + result.custom_audiences.length + " items");
  Logger.log("   Lookalike Audiences: " + result.lookalike_audiences.length + " items");
  
  return result;
}

function convertObjectToArray(obj) {
  if (!obj || typeof obj !== 'object') return [];
  var arr = [];
  for (var key in obj) {
    if (obj.hasOwnProperty(key)) {
      arr.push(obj[key]);
    }
  }
  return arr;
}

/***********************
 * FETCH CREATIVES (SIMPLE - POST ID ONLY WITH RETRY)
 ***********************/
function fetchCreativesSimple(adIds) {
  if (!adIds || !adIds.length) return {};
  
  var ACCESS_TOKEN = CONFIG.ACCESS_TOKEN;
  var GRAPH_VERSION = CONFIG.GRAPH_VERSION;
  var result = {};
  var failedIds = [];

  for (var i = 0; i < adIds.length; i++) {
    var adId = adIds[i];
    try {
      var fields = "creative{effective_object_story_id,object_story_id}";
      
      var url = "https://graph.facebook.com/" + GRAPH_VERSION + "/" + adId +
        "?fields=" + encodeURIComponent(fields) +
        "&access_token=" + ACCESS_TOKEN;
      
      // ✅ ครั้งที่ 1: พยายามดึงข้อมูล
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      
      // ❌ ถ้าไม่สำเร็จ ลองใหม่อีกครั้ง
      if (res.getResponseCode() !== 200) {
        Logger.log("⚠️ [" + adId + "] ดึงไม่สำเร็จ (ครั้งที่ 1) - รอ 1 วินาทีแล้วลองใหม่...");
        Utilities.sleep(1000); // รอ 1 วินาที
        
        // ✅ ครั้งที่ 2: ลองใหม่
        res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
        
        if (res.getResponseCode() !== 200) {
          Logger.log("❌ [" + adId + "] ดึงไม่สำเร็จ (ครั้งที่ 2) - ข้ามไป");
          failedIds.push(adId);
          continue;
        } else {
          Logger.log("✅ [" + adId + "] ดึงสำเร็จในครั้งที่ 2");
        }
      }

      var json = JSON.parse(res.getContentText());
      var creative = json.creative;
      
      var postId = null;

      if (creative) {
        postId = creative.effective_object_story_id || creative.object_story_id || null;
        
        if (postId) {
          Logger.log("✅ [" + adId + "] พบ Post ID: " + postId);
        } else {
          Logger.log("ℹ️ [" + adId + "] ไม่มี Post ID (โฆษณาประเภท Direct Link หรือ Lead Form)");
        }
      }

      result[adId] = {
        id: adId,
        effective_object_story_id: postId
      };

    } catch (err) {
      Logger.log("❌ fetch creative error for " + adId + ": " + err);
      failedIds.push(adId);
    }
  }

  var successCount = Object.keys(result).length;
  var failedCount = failedIds.length;
  
  Logger.log("✅ ดึงสำเร็จ: " + successCount + "/" + adIds.length + " โฆษณา");
  
  if (failedCount > 0) {
    Logger.log("⚠️ ดึงไม่สำเร็จ: " + failedCount + " โฆษณา");
    Logger.log("   Ad IDs ที่ดึงไม่สำเร็จ: " + failedIds.slice(0, 5).join(", ") + (failedIds.length > 5 ? "..." : ""));
  }
  
  return result;
}

/***********************
 * PARSE AD ROW
 ***********************/
function parseAdRow(r, creative, status) {
  try {
    var actions = Array.isArray(r.actions) ? r.actions : [];
    var values = Array.isArray(r.action_values) ? r.action_values : [];
    var costPerAction = Array.isArray(r.cost_per_action_type) ? r.cost_per_action_type : [];
    var videoActions = Array.isArray(r.video_thruplay_watched_actions) ? r.video_thruplay_watched_actions : [];
    var videoPlayActions = Array.isArray(r.video_play_actions) ? r.video_play_actions : [];
    var video30sActions = Array.isArray(r.video_30_sec_watched_actions) ? r.video_30_sec_watched_actions : [];
    var videoP25Actions = Array.isArray(r.video_p25_watched_actions) ? r.video_p25_watched_actions : [];
    var videoP50Actions = Array.isArray(r.video_p50_watched_actions) ? r.video_p50_watched_actions : [];
    var videoP75Actions = Array.isArray(r.video_p75_watched_actions) ? r.video_p75_watched_actions : [];
    var videoP95Actions = Array.isArray(r.video_p95_watched_actions) ? r.video_p95_watched_actions : [];
    var videoP100Actions = Array.isArray(r.video_p100_watched_actions) ? r.video_p100_watched_actions : [];
    var videoAvgTimeActions = Array.isArray(r.video_avg_time_watched_actions) ? r.video_avg_time_watched_actions : [];

    function getAct(t) {
      var found = actions.filter(function(x) { return x.action_type === t; })[0];
      return parseFloat(found ? found.value : 0);
    }
    
    function getVal(t) {
      var found = values.filter(function(x) { return x.action_type === t; })[0];
      return parseFloat(found ? found.value : 0);
    }
    
    function getCost(t) {
      var found = costPerAction.filter(function(x) { return x.action_type === t; })[0];
      return parseFloat(found ? found.value : 0);
    }

    var adId = r.ad_id || "";
    var effectiveObjectStoryId = null;
    var postUrl = "";
    
    if (creative) {
      effectiveObjectStoryId = creative.effective_object_story_id || null;
    }

    if (effectiveObjectStoryId && effectiveObjectStoryId.indexOf("_") > -1) {
      var parts = effectiveObjectStoryId.split("_");
      postUrl = "https://www.facebook.com/" + parts[0] + "/posts/" + parts[1];
    }
    
    var spend = Number(r.spend) || 0;
    
    var metaPurchase = 0;
    metaPurchase = getAct("onsite_conversion.purchase");
    if (metaPurchase === 0) metaPurchase = getAct("onsite_app_purchase");
    if (metaPurchase === 0) metaPurchase = getAct("onsite_web_app_purchase");
    if (metaPurchase === 0) metaPurchase = getAct("purchase");
    
    var websitePurchase = getAct("offsite_conversion.fb_pixel_custom");
    var omniPurchase = getAct("omni_purchase");
    var costPerMetaPurchase = metaPurchase > 0 ? spend / metaPurchase : 0;
    var costPerWebsitePurchase = websitePurchase > 0 ? spend / websitePurchase : 0;
    
    var metaPurchaseValue = 0;
    metaPurchaseValue = getVal("onsite_conversion.purchase");
    if (metaPurchaseValue === 0) metaPurchaseValue = getVal("onsite_app_purchase");
    if (metaPurchaseValue === 0) metaPurchaseValue = getVal("onsite_web_app_purchase");
    if (metaPurchaseValue === 0) metaPurchaseValue = getVal("purchase");
    
    var websitePurchaseValue = getVal("offsite_conversion.fb_pixel_custom");
    var omniPurchaseValue = getVal("omni_purchase");

    return {
      id: adId,
      name: r.ad_name || "",
      campaign: r.campaign_name || "",
      adset: r.adset_name || "",
      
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
      video_view_3s: video30sActions.length > 0 ? Number(video30sActions[0].value) || 0 : 0,
      video_view_15s: getAct("video_view"),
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
      
      link_click: getAct("link_click"),
      post_engagement: getAct("post_engagement"),
      page_engagement: getAct("page_engagement"),
      post_reaction: getAct("post_reaction"),
      post_comment: getAct("comment"),
      post_share: getAct("post"),
      post_save: getAct("post_save"),
      photo_view: getAct("photo_view"),
      video_view: getAct("video_view"),
      
      landing_page_view: getAct("landing_page_view"),
      cost_per_landing_page_view: getCost("landing_page_view"),
      
      messaging_conversation_started: getAct("onsite_conversion.messaging_conversation_started_7d"),
      cost_per_messaging_conversation_started: getCost("onsite_conversion.messaging_conversation_started_7d"),
      messaging_first_reply: getAct("onsite_conversion.messaging_first_reply"),
      
      purchase: metaPurchase,
      purchase_website: websitePurchase,
      add_to_cart: getAct("add_to_cart"),
      initiate_checkout: getAct("initiate_checkout"),
      lead: getAct("lead"),
      complete_registration: getAct("complete_registration"),
      add_payment_info: getAct("add_payment_info"),
      add_to_wishlist: getAct("add_to_wishlist"),
      view_content: getAct("view_content"),
      search: getAct("search"),
      
      purchase_value: metaPurchaseValue,
      purchase_conversion_value: omniPurchaseValue,
      website_purchase_conversion_value: websitePurchaseValue,
      
      cost_per_purchase: costPerMetaPurchase,
      cost_per_purchase_website: costPerWebsitePurchase,
      cost_per_add_to_cart: getCost("add_to_cart"),
      cost_per_lead: getCost("lead"),
      
      purchase_roas: spend > 0 ? metaPurchaseValue / spend : 0,
      mobile_app_purchase_roas: spend > 0 ? getVal("mobile_app_purchase") / spend : 0,
      website_purchase_roas: r.website_purchase_roas && r.website_purchase_roas[0] ? parseFloat(r.website_purchase_roas[0].value) : 0,
      omni_purchase_roas: spend > 0 ? omniPurchaseValue / spend : 0,
      roas: spend > 0 ? metaPurchaseValue / spend : 0,
      
      purchase_1d_click: getAct("offsite_conversion.fb_pixel_purchase"),
      purchase_7d_click: getAct("offsite_conversion.fb_pixel_purchase"),
      purchase_28d_click: getAct("offsite_conversion.fb_pixel_purchase"),
      purchase_1d_view: getAct("offsite_conversion.fb_pixel_purchase"),
      purchase_conversion_value_1d_click: getVal("offsite_conversion.fb_pixel_purchase"),
      purchase_conversion_value_7d_click: getVal("offsite_conversion.fb_pixel_purchase"),
      
      quality_ranking: r.quality_ranking || null,
      engagement_rate_ranking: r.engagement_rate_ranking || null,
      conversion_rate_ranking: r.conversion_rate_ranking || null,
      relevance_score: 0,
      
      delivery_status: null,
      bid_amount: 0,
      budget_remaining: 0,
      
      custom_event: getAct("custom_event"),
      custom_conversion: getAct("offsite_conversion.custom"),
      app_custom_event: getAct("app_custom_event"),
      offsite_conversion: getAct("offsite_conversion"),
      
      meta_purchases: metaPurchase,
      meta_purchase_value: metaPurchaseValue,
      
      effective_object_story_id: effectiveObjectStoryId,
      postUrl: postUrl,
      
      status: status || "UNKNOWN"
    };
  } catch (err) {
    Logger.log("❌ parseAdRow error: " + err);
    return null;
  }
}

/***********************
 * SUM TOTALS
 ***********************/
function sumTotals(ads) {
  if (!ads || !ads.length) return {};
  
  function sum(field) {
    return ads.reduce(function(total, ad) {
      return total + (parseFloat(ad[field]) || 0);
    }, 0);
  }
  
  function avg(field) {
    var validValues = ads.filter(function(ad) {
      return ad[field] != null && ad[field] !== 0;
    });
    if (validValues.length === 0) return 0;
    var total = validValues.reduce(function(sum, ad) {
      return sum + parseFloat(ad[field]);
    }, 0);
    return total / validValues.length;
  }
  
  var totalSpend = sum("spend");
  var totalMetaPurchaseValue = sum("purchase_value");
  var totalWebsitePurchaseValue = sum("website_purchase_conversion_value");
  var totalMetaPurchases = sum("purchase");
  var totalWebsitePurchases = sum("purchase_website");
  
  return {
    spend: totalSpend,
    clicks: sum("clicks"),
    impressions: sum("impressions"),
    reach: sum("reach"),
    frequency: avg("frequency"),
    ctr: avg("ctr"),
    cpc: avg("cpc"),
    cpm: avg("cpm"),
    cpp: avg("cpp"),
    inline_link_clicks: sum("inline_link_clicks"),
    inline_link_click_ctr: avg("inline_link_click_ctr"),
    cost_per_inline_link_click: avg("cost_per_inline_link_click"),
    unique_clicks: sum("unique_clicks"),
    unique_ctr: avg("unique_ctr"),
    cost_per_unique_click: avg("cost_per_unique_click"),
    inline_post_engagement: sum("inline_post_engagement"),
    cost_per_inline_post_engagement: avg("cost_per_inline_post_engagement"),
    video_play: sum("video_play"),
    video_view_3s: sum("video_view_3s"),
    video_view_15s: sum("video_view_15s"),
    video_p25_watched: sum("video_p25_watched"),
    video_p50_watched: sum("video_p50_watched"),
    video_p75_watched: sum("video_p75_watched"),
    video_p95_watched: sum("video_p95_watched"),
    video_p100_watched: sum("video_p100_watched"),
    video_avg_time_watched: avg("video_avg_time_watched"),
    thruplays: sum("thruplays"),
    cost_per_thruplay: avg("cost_per_thruplay"),
    outbound_clicks: sum("outbound_clicks"),
    outbound_clicks_ctr: avg("outbound_clicks_ctr"),
    cost_per_outbound_click: avg("cost_per_outbound_click"),
    unique_outbound_clicks: sum("unique_outbound_clicks"),
    link_click: sum("link_click"),
    post_engagement: sum("post_engagement"),
    page_engagement: sum("page_engagement"),
    post_reaction: sum("post_reaction"),
    post_comment: sum("post_comment"),
    post_share: sum("post_share"),
    post_save: sum("post_save"),
    photo_view: sum("photo_view"),
    video_view: sum("video_view"),
    landing_page_view: sum("landing_page_view"),
    cost_per_landing_page_view: avg("cost_per_landing_page_view"),
    messaging_conversation_started: sum("messaging_conversation_started"),
    cost_per_messaging_conversation_started: avg("cost_per_messaging_conversation_started"),
    messaging_first_reply: sum("messaging_first_reply"),
    purchase: totalMetaPurchases,
    purchase_website: totalWebsitePurchases,
    add_to_cart: sum("add_to_cart"),
    initiate_checkout: sum("initiate_checkout"),
    lead: sum("lead"),
    complete_registration: sum("complete_registration"),
    add_payment_info: sum("add_payment_info"),
    add_to_wishlist: sum("add_to_wishlist"),
    view_content: sum("view_content"),
    search: sum("search"),
    purchase_value: totalMetaPurchaseValue,
    purchase_conversion_value: sum("purchase_conversion_value"),
    website_purchase_conversion_value: totalWebsitePurchaseValue,
    cost_per_purchase: totalMetaPurchases > 0 ? totalSpend / totalMetaPurchases : 0,
    cost_per_purchase_website: totalWebsitePurchases > 0 ? totalSpend / totalWebsitePurchases : 0,
    cost_per_add_to_cart: avg("cost_per_add_to_cart"),
    cost_per_lead: avg("cost_per_lead"),
    purchase_roas: totalSpend > 0 ? totalMetaPurchaseValue / totalSpend : 0,
    mobile_app_purchase_roas: avg("mobile_app_purchase_roas"),
    website_purchase_roas: totalSpend > 0 ? totalWebsitePurchaseValue / totalSpend : 0,
    omni_purchase_roas: avg("omni_purchase_roas"),
    roas: totalSpend > 0 ? totalMetaPurchaseValue / totalSpend : 0,
    purchase_1d_click: sum("purchase_1d_click"),
    purchase_7d_click: sum("purchase_7d_click"),
    purchase_28d_click: sum("purchase_28d_click"),
    purchase_1d_view: sum("purchase_1d_view"),
    purchase_conversion_value_1d_click: sum("purchase_conversion_value_1d_click"),
    purchase_conversion_value_7d_click: sum("purchase_conversion_value_7d_click"),
    quality_ranking: null,
    engagement_rate_ranking: null,
    conversion_rate_ranking: null,
    relevance_score: 0,
    delivery_status: null,
    bid_amount: 0,
    budget_remaining: 0,
    custom_event: sum("custom_event"),
    custom_conversion: sum("custom_conversion"),
    app_custom_event: sum("app_custom_event"),
    offsite_conversion: sum("offsite_conversion"),
    meta_purchases: totalMetaPurchases,
    meta_purchase_value: totalMetaPurchaseValue
  };
}

/***********************
 * PARSE AUDIENCE ROW
 ***********************/
function parseAudienceRow(r) {
  var actions = Array.isArray(r.actions) ? r.actions : [];
  var values = Array.isArray(r.action_values) ? r.action_values : [];
  var costPerAction = Array.isArray(r.cost_per_action_type) ? r.cost_per_action_type : [];
  
  function getAct(t) {
    var found = actions.filter(function(x) { return x.action_type === t; })[0];
    return parseFloat(found ? found.value : 0);
  }
  
  function getVal(t) {
    var found = values.filter(function(x) { return x.action_type === t; })[0];
    return parseFloat(found ? found.value : 0);
  }
  
  function getCost(t) {
    var found = costPerAction.filter(function(x) { return x.action_type === t; })[0];
    return parseFloat(found ? found.value : 0);
  }
  
  var spend = Number(r.spend) || 0;
  var metaPurchase = 0;
  metaPurchase = getAct("onsite_conversion.purchase");
  if (metaPurchase === 0) metaPurchase = getAct("onsite_app_purchase");
  if (metaPurchase === 0) metaPurchase = getAct("onsite_web_app_purchase");
  if (metaPurchase === 0) metaPurchase = getAct("purchase");
  
  var metaPurchaseValue = 0;
  metaPurchaseValue = getVal("onsite_conversion.purchase");
  if (metaPurchaseValue === 0) metaPurchaseValue = getVal("onsite_app_purchase");
  if (metaPurchaseValue === 0) metaPurchaseValue = getVal("onsite_web_app_purchase");
  if (metaPurchaseValue === 0) metaPurchaseValue = getVal("purchase");
  
  return {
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
    
    add_to_cart: getAct("add_to_cart"),
    cost_per_add_to_cart: getCost("add_to_cart"),
    initiate_checkout: getAct("initiate_checkout"),
    lead: getAct("lead"),
    cost_per_lead: getCost("lead"),
    complete_registration: getAct("complete_registration"),
    add_payment_info: getAct("add_payment_info"),
    add_to_wishlist: getAct("add_to_wishlist"),
    view_content: getAct("view_content"),
    search: getAct("search"),
    
    link_click: getAct("link_click"),
    photo_view: getAct("photo_view"),
    landing_page_view: getAct("landing_page_view"),
    cost_per_landing_page_view: getCost("landing_page_view"),
    
    post_engagement: getAct("post_engagement"),
    page_engagement: getAct("page_engagement"),
    post_reaction: getAct("post_reaction"),
    post_comment: getAct("comment"),
    post_share: getAct("post"),
    post_save: getAct("post_save"),
    
    messaging_conversation_started: getAct("onsite_conversion.messaging_conversation_started_7d"),
    cost_per_messaging_conversation_started: getCost("onsite_conversion.messaging_conversation_started_7d"),
    messaging_first_reply: getAct("onsite_conversion.messaging_first_reply")
  };
}

/***********************
 * FETCH AUDIENCE INSIGHTS
 ***********************/
function fetchAudience(sinceDate, untilDate) {
  try {
    var timeRange = {
      since: sinceDate,
      until: untilDate
    };
    
    var ACCESS_TOKEN = CONFIG.ACCESS_TOKEN;
    var GRAPH_VERSION = CONFIG.GRAPH_VERSION;
    var AD_ACCOUNT_ID = CONFIG.AD_ACCOUNT_ID;
    
    var results = {
      demographics: [],
      regions: [],
      devices: [],
      placements: []
    };
    
    Logger.log("📊 Fetching demographics (age + gender)...");
    var demographicsUrl =
      "https://graph.facebook.com/" + GRAPH_VERSION + "/act_" + AD_ACCOUNT_ID + "/insights" +
      "?level=account&limit=100" +
      "&fields=spend,impressions,clicks,reach,frequency,ctr,cpc,cpm,cpp," +
      "inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click," +
      "unique_clicks,unique_ctr,cost_per_unique_click," +
      "outbound_clicks,outbound_clicks_ctr,cost_per_outbound_click," +
      "inline_post_engagement,cost_per_inline_post_engagement," +
      "actions,action_values,cost_per_action_type," +
      "conversions,conversion_values,cost_per_conversion" +
      "&breakdowns=age,gender" +
      "&time_range=" + encodeURIComponent(JSON.stringify(timeRange)) +
      "&access_token=" + ACCESS_TOKEN;
    
    var res1 = UrlFetchApp.fetch(demographicsUrl, { muteHttpExceptions: true });
    if (res1.getResponseCode() === 200) {
      var json1 = JSON.parse(res1.getContentText());
      results.demographics = (json1.data || []).map(function(r) {
        var parsed = parseAudienceRow(r);
        return {
          age: r.age || "-",
          gender: r.gender || "-",
          reach: parsed.reach,
          impressions: parsed.impressions,
          spend: parsed.spend,
          clicks: parsed.clicks,
          frequency: parsed.frequency,
          ctr: parsed.ctr,
          cpc: parsed.cpc,
          cpm: parsed.cpm,
          cpp: parsed.cpp,
          inline_link_clicks: parsed.inline_link_clicks,
          inline_link_click_ctr: parsed.inline_link_click_ctr,
          cost_per_inline_link_click: parsed.cost_per_inline_link_click,
          unique_clicks: parsed.unique_clicks,
          unique_ctr: parsed.unique_ctr,
          cost_per_unique_click: parsed.cost_per_unique_click,
          outbound_clicks: parsed.outbound_clicks,
          outbound_clicks_ctr: parsed.outbound_clicks_ctr,
          cost_per_outbound_click: parsed.cost_per_outbound_click,
          inline_post_engagement: parsed.inline_post_engagement,
          cost_per_inline_post_engagement: parsed.cost_per_inline_post_engagement,
          purchase: parsed.purchase,
          purchase_value: parsed.purchase_value,
          cost_per_purchase: parsed.cost_per_purchase,
          roas: parsed.roas,
          add_to_cart: parsed.add_to_cart,
          cost_per_add_to_cart: parsed.cost_per_add_to_cart,
          initiate_checkout: parsed.initiate_checkout,
          lead: parsed.lead,
          cost_per_lead: parsed.cost_per_lead,
          complete_registration: parsed.complete_registration,
          add_payment_info: parsed.add_payment_info,
          add_to_wishlist: parsed.add_to_wishlist,
          view_content: parsed.view_content,
          search: parsed.search,
          link_click: parsed.link_click,
          photo_view: parsed.photo_view,
          landing_page_view: parsed.landing_page_view,
          cost_per_landing_page_view: parsed.cost_per_landing_page_view,
          post_engagement: parsed.post_engagement,
          page_engagement: parsed.page_engagement,
          post_reaction: parsed.post_reaction,
          post_comment: parsed.post_comment,
          post_share: parsed.post_share,
          post_save: parsed.post_save,
          messaging_conversation_started: parsed.messaging_conversation_started,
          cost_per_messaging_conversation_started: parsed.cost_per_messaging_conversation_started,
          messaging_first_reply: parsed.messaging_first_reply
        };
      });
      Logger.log("   ✅ Demographics: " + results.demographics.length + " rows");
    }
    
    Logger.log("📊 Fetching regions...");
    var regionsUrl =
      "https://graph.facebook.com/" + GRAPH_VERSION + "/act_" + AD_ACCOUNT_ID + "/insights" +
      "?level=account&limit=100" +
      "&fields=spend,impressions,clicks,reach,frequency,ctr,cpc,cpm,cpp," +
      "inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click," +
      "unique_clicks,unique_ctr,cost_per_unique_click," +
      "outbound_clicks,outbound_clicks_ctr,cost_per_outbound_click," +
      "inline_post_engagement,cost_per_inline_post_engagement," +
      "actions,action_values,cost_per_action_type," +
      "conversions,conversion_values,cost_per_conversion" +
      "&breakdowns=region" +
      "&time_range=" + encodeURIComponent(JSON.stringify(timeRange)) +
      "&access_token=" + ACCESS_TOKEN;
    
    var res2 = UrlFetchApp.fetch(regionsUrl, { muteHttpExceptions: true });
    if (res2.getResponseCode() === 200) {
      var json2 = JSON.parse(res2.getContentText());
      results.regions = (json2.data || []).map(function(r) {
        var parsed = parseAudienceRow(r);
        return {
          region: r.region || "-",
          reach: parsed.reach,
          impressions: parsed.impressions,
          spend: parsed.spend,
          clicks: parsed.clicks,
          frequency: parsed.frequency,
          ctr: parsed.ctr,
          cpc: parsed.cpc,
          cpm: parsed.cpm,
          cpp: parsed.cpp,
          inline_link_clicks: parsed.inline_link_clicks,
          inline_link_click_ctr: parsed.inline_link_click_ctr,
          cost_per_inline_link_click: parsed.cost_per_inline_link_click,
          unique_clicks: parsed.unique_clicks,
          unique_ctr: parsed.unique_ctr,
          cost_per_unique_click: parsed.cost_per_unique_click,
          outbound_clicks: parsed.outbound_clicks,
          outbound_clicks_ctr: parsed.outbound_clicks_ctr,
          cost_per_outbound_click: parsed.cost_per_outbound_click,
          inline_post_engagement: parsed.inline_post_engagement,
          cost_per_inline_post_engagement: parsed.cost_per_inline_post_engagement,
          purchase: parsed.purchase,
          purchase_value: parsed.purchase_value,
          cost_per_purchase: parsed.cost_per_purchase,
          roas: parsed.roas,
          add_to_cart: parsed.add_to_cart,
          cost_per_add_to_cart: parsed.cost_per_add_to_cart,
          initiate_checkout: parsed.initiate_checkout,
          lead: parsed.lead,
          cost_per_lead: parsed.cost_per_lead,
          complete_registration: parsed.complete_registration,
          add_payment_info: parsed.add_payment_info,
          add_to_wishlist: parsed.add_to_wishlist,
          view_content: parsed.view_content,
          search: parsed.search,
          link_click: parsed.link_click,
          photo_view: parsed.photo_view,
          landing_page_view: parsed.landing_page_view,
          cost_per_landing_page_view: parsed.cost_per_landing_page_view,
          post_engagement: parsed.post_engagement,
          page_engagement: parsed.page_engagement,
          post_reaction: parsed.post_reaction,
          post_comment: parsed.post_comment,
          post_share: parsed.post_share,
          post_save: parsed.post_save,
          messaging_conversation_started: parsed.messaging_conversation_started,
          cost_per_messaging_conversation_started: parsed.cost_per_messaging_conversation_started,
          messaging_first_reply: parsed.messaging_first_reply
        };
      });
      Logger.log("   ✅ Regions: " + results.regions.length + " rows");
    }
    
    Logger.log("📊 Fetching devices...");
    var devicesUrl =
      "https://graph.facebook.com/" + GRAPH_VERSION + "/act_" + AD_ACCOUNT_ID + "/insights" +
      "?level=account&limit=100" +
      "&fields=spend,impressions,clicks,reach,frequency,ctr,cpc,cpm,cpp," +
      "inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click," +
      "unique_clicks,unique_ctr,cost_per_unique_click," +
      "outbound_clicks,outbound_clicks_ctr,cost_per_outbound_click," +
      "inline_post_engagement,cost_per_inline_post_engagement," +
      "actions,action_values,cost_per_action_type," +
      "conversions,conversion_values,cost_per_conversion" +
      "&breakdowns=device_platform" +
      "&time_range=" + encodeURIComponent(JSON.stringify(timeRange)) +
      "&access_token=" + ACCESS_TOKEN;
    
    var res3 = UrlFetchApp.fetch(devicesUrl, { muteHttpExceptions: true });
    if (res3.getResponseCode() === 200) {
      var json3 = JSON.parse(res3.getContentText());
      results.devices = (json3.data || []).map(function(r) {
        var parsed = parseAudienceRow(r);
        return {
          device: r.device_platform || "-",
          reach: parsed.reach,
          impressions: parsed.impressions,
          spend: parsed.spend,
          clicks: parsed.clicks,
          frequency: parsed.frequency,
          ctr: parsed.ctr,
          cpc: parsed.cpc,
          cpm: parsed.cpm,
          cpp: parsed.cpp,
          inline_link_clicks: parsed.inline_link_clicks,
          inline_link_click_ctr: parsed.inline_link_click_ctr,
          cost_per_inline_link_click: parsed.cost_per_inline_link_click,
          unique_clicks: parsed.unique_clicks,
          unique_ctr: parsed.unique_ctr,
          cost_per_unique_click: parsed.cost_per_unique_click,
          outbound_clicks: parsed.outbound_clicks,
          outbound_clicks_ctr: parsed.outbound_clicks_ctr,
          cost_per_outbound_click: parsed.cost_per_outbound_click,
          inline_post_engagement: parsed.inline_post_engagement,
          cost_per_inline_post_engagement: parsed.cost_per_inline_post_engagement,
          purchase: parsed.purchase,
          purchase_value: parsed.purchase_value,
          cost_per_purchase: parsed.cost_per_purchase,
          roas: parsed.roas,
          add_to_cart: parsed.add_to_cart,
          cost_per_add_to_cart: parsed.cost_per_add_to_cart,
          initiate_checkout: parsed.initiate_checkout,
          lead: parsed.lead,
          cost_per_lead: parsed.cost_per_lead,
          complete_registration: parsed.complete_registration,
          add_payment_info: parsed.add_payment_info,
          add_to_wishlist: parsed.add_to_wishlist,
          view_content: parsed.view_content,
          search: parsed.search,
          link_click: parsed.link_click,
          photo_view: parsed.photo_view,
          landing_page_view: parsed.landing_page_view,
          cost_per_landing_page_view: parsed.cost_per_landing_page_view,
          post_engagement: parsed.post_engagement,
          page_engagement: parsed.page_engagement,
          post_reaction: parsed.post_reaction,
          post_comment: parsed.post_comment,
          post_share: parsed.post_share,
          post_save: parsed.post_save,
          messaging_conversation_started: parsed.messaging_conversation_started,
          cost_per_messaging_conversation_started: parsed.cost_per_messaging_conversation_started,
          messaging_first_reply: parsed.messaging_first_reply
        };
      });
      Logger.log("   ✅ Devices: " + results.devices.length + " rows");
    }
    
    Logger.log("📊 Fetching placements...");
    var placementsUrl =
      "https://graph.facebook.com/" + GRAPH_VERSION + "/act_" + AD_ACCOUNT_ID + "/insights" +
      "?level=account&limit=100" +
      "&fields=spend,impressions,clicks,reach,frequency,ctr,cpc,cpm,cpp," +
      "inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click," +
      "unique_clicks,unique_ctr,cost_per_unique_click," +
      "outbound_clicks,outbound_clicks_ctr,cost_per_outbound_click," +
      "inline_post_engagement,cost_per_inline_post_engagement," +
      "actions,action_values,cost_per_action_type," +
      "conversions,conversion_values,cost_per_conversion" +
      "&breakdowns=publisher_platform,platform_position" +
      "&time_range=" + encodeURIComponent(JSON.stringify(timeRange)) +
      "&access_token=" + ACCESS_TOKEN;
    
    var res4 = UrlFetchApp.fetch(placementsUrl, { muteHttpExceptions: true });
    if (res4.getResponseCode() === 200) {
      var json4 = JSON.parse(res4.getContentText());
      results.placements = (json4.data || []).map(function(r) {
        var parsed = parseAudienceRow(r);
        return {
          publisher: r.publisher_platform || "-",
          position: r.platform_position || "-",
          reach: parsed.reach,
          impressions: parsed.impressions,
          spend: parsed.spend,
          clicks: parsed.clicks,
          frequency: parsed.frequency,
          ctr: parsed.ctr,
          cpc: parsed.cpc,
          cpm: parsed.cpm,
          cpp: parsed.cpp,
          inline_link_clicks: parsed.inline_link_clicks,
          inline_link_click_ctr: parsed.inline_link_click_ctr,
          cost_per_inline_link_click: parsed.cost_per_inline_link_click,
          unique_clicks: parsed.unique_clicks,
          unique_ctr: parsed.unique_ctr,
          cost_per_unique_click: parsed.cost_per_unique_click,
          outbound_clicks: parsed.outbound_clicks,
          outbound_clicks_ctr: parsed.outbound_clicks_ctr,
          cost_per_outbound_click: parsed.cost_per_outbound_click,
          inline_post_engagement: parsed.inline_post_engagement,
          cost_per_inline_post_engagement: parsed.cost_per_inline_post_engagement,
          purchase: parsed.purchase,
          purchase_value: parsed.purchase_value,
          cost_per_purchase: parsed.cost_per_purchase,
          roas: parsed.roas,
          add_to_cart: parsed.add_to_cart,
          cost_per_add_to_cart: parsed.cost_per_add_to_cart,
          initiate_checkout: parsed.initiate_checkout,
          lead: parsed.lead,
          cost_per_lead: parsed.cost_per_lead,
          complete_registration: parsed.complete_registration,
          add_payment_info: parsed.add_payment_info,
          add_to_wishlist: parsed.add_to_wishlist,
          view_content: parsed.view_content,
          search: parsed.search,
          link_click: parsed.link_click,
          photo_view: parsed.photo_view,
          landing_page_view: parsed.landing_page_view,
          cost_per_landing_page_view: parsed.cost_per_landing_page_view,
          post_engagement: parsed.post_engagement,
          page_engagement: parsed.page_engagement,
          post_reaction: parsed.post_reaction,
          post_comment: parsed.post_comment,
          post_share: parsed.post_share,
          post_save: parsed.post_save,
          messaging_conversation_started: parsed.messaging_conversation_started,
          cost_per_messaging_conversation_started: parsed.cost_per_messaging_conversation_started,
          messaging_first_reply: parsed.messaging_first_reply
        };
      });
      Logger.log("   ✅ Placements: " + results.placements.length + " rows");
    }
    
    Logger.log("✅ Audience insights complete!");
    return results;
    
  } catch (e) {
    Logger.log("❌ fetchAudience error: " + e);
    return {
      demographics: [],
      regions: [],
      devices: [],
      placements: []
    };
  }
}

/***********************
 * CLEAR CACHE (PUBLIC FUNCTION)
 ***********************/
function clearCache() {
  return clearAllCache();
}

/**
 * ดึงรูปภาพโฆษณาจาก Facebook Creative API
 */
function getAdCreativeImage(adId) {
  try {
    var accessToken = getAccessToken_();
    
    // ดึงข้อมูล creative ของ ad
    var url = 'https://graph.facebook.com/v18.0/' + adId + 
              '?fields=creative{image_url,thumbnail_url,image_hash,object_story_spec}' +
              '&access_token=' + accessToken;
    
    var response = UrlFetchApp.fetch(url, {muteHttpExceptions: true});
    var data = JSON.parse(response.getContentText());
    
    if (response.getResponseCode() !== 200) {
      Logger.log('❌ API Error: ' + JSON.stringify(data));
      return null;
    }
    
    Logger.log('🔍 Creative data: ' + JSON.stringify(data));
    
    // ลำดับความสำคัญในการหารูป
    if (data.creative) {
      // 1. ลองใช้ image_url
      if (data.creative.image_url) {
        Logger.log('✅ Found image_url: ' + data.creative.image_url);
        return data.creative.image_url;
      }
      
      // 2. ลองใช้ thumbnail_url
      if (data.creative.thumbnail_url) {
        Logger.log('✅ Found thumbnail_url: ' + data.creative.thumbnail_url);
        return data.creative.thumbnail_url;
      }
      
      // 3. ลองสร้าง URL จาก image_hash
      if (data.creative.image_hash) {
        var imageHashUrl = 'https://scontent.xx.fbcdn.net/v/t45.1600-4/' + data.creative.image_hash;
        Logger.log('✅ Created URL from image_hash: ' + imageHashUrl);
        return imageHashUrl;
      }
      
      // 4. ลองหาจาก object_story_spec
      if (data.creative.object_story_spec) {
        var spec = data.creative.object_story_spec;
        
        // 4.1 Link data
        if (spec.link_data) {
          if (spec.link_data.picture) {
            Logger.log('✅ Found picture in link_data');
            return spec.link_data.picture;
          }
          if (spec.link_data.image_hash) {
            var linkImageUrl = 'https://scontent.xx.fbcdn.net/v/t45.1600-4/' + spec.link_data.image_hash;
            Logger.log('✅ Created URL from link_data.image_hash');
            return linkImageUrl;
          }
        }
        
        // 4.2 Video data
        if (spec.video_data && spec.video_data.image_url) {
          Logger.log('✅ Found image_url in video_data');
          return spec.video_data.image_url;
        }
      }
    }
    
    Logger.log('❌ No image found for ad: ' + adId);
    return null;
    
  } catch (e) {
    Logger.log('❌ Error fetching creative image: ' + e.toString());
    return null;
  }
}

/**
 * ดึงรูปภาพจาก Ad Creative
 */
function getAdCreativeImage(adId) {
  try {
    var accessToken = getAccessToken_();
    
    // Method 1: ลองดึงจาก Ad Creative
    var creativeUrl = 'https://graph.facebook.com/v18.0/' + adId + 
                      '?fields=creative{image_url,thumbnail_url,object_story_spec{link_data{picture,image_hash}}}' +
                      '&access_token=' + accessToken;
    
    var response = UrlFetchApp.fetch(creativeUrl, {muteHttpExceptions: true});
    var data = JSON.parse(response.getContentText());
    
    Logger.log('🔍 Creative Response: ' + JSON.stringify(data));
    
    if (data.creative) {
      if (data.creative.image_url) return data.creative.image_url;
      if (data.creative.thumbnail_url) return data.creative.thumbnail_url;
      
      if (data.creative.object_story_spec && data.creative.object_story_spec.link_data) {
        if (data.creative.object_story_spec.link_data.picture) {
          return data.creative.object_story_spec.link_data.picture;
        }
      }
    }
    
    // Method 2: ลองดึงจาก Ad Preview
    var previewUrl = 'https://graph.facebook.com/v18.0/' + adId + 
                     '/previews?ad_format=DESKTOP_FEED_STANDARD' +
                     '&access_token=' + accessToken;
    
    var previewResponse = UrlFetchApp.fetch(previewUrl, {muteHttpExceptions: true});
    var previewData = JSON.parse(previewResponse.getContentText());
    
    Logger.log('🔍 Preview Response: ' + JSON.stringify(previewData));
    
    if (previewData.data && previewData.data.length > 0) {
      var body = previewData.data[0].body || '';
      var imgMatch = body.match(/src="([^"]+)"/);
      if (imgMatch && imgMatch[1]) {
        return imgMatch[1];
      }
    }
    
    Logger.log('❌ No image found for ad: ' + adId);
    return null;
    
  } catch (e) {
    Logger.log('❌ Error: ' + e.toString());
    return null;
  }
}