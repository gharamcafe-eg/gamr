/* builds the photo rail and the printed menu from dishes.js */
(function(){
  var D = window.GAMR_DISHES || {};
  var rail = document.getElementById('rail'), groups = document.getElementById('groups');
  if (!groups) return;
  var GROUPS = [
    { id:'charcoal', title:'من الفحم', lat:'Charcoal', ids:[
      ['kebab','لحمة بلدي مفرومة، على الفحم'],['ribs','ريش صغيرة، بتتشوي على نار هادية'],
      ['kofta','بالبهارات والطماطم'],['chicken','متبّلة ليلة كاملة قبل الشوي'],
      ['mixed','كباب وريش وكفتة، تكفي اتنين']]},
    { id:'tagine', title:'من الطواجن', lat:'Tagine', ids:[
      ['bamya','على نار هادية'],['tagine','بطاطس وبهارات وشوية صلصة'],['molokhia','مع أرز وسلطة']]},
    { id:'mezze', title:'المقبلات والعيش', lat:'Mezze', ids:[
      ['tahini','بالليمون'],['baba','باذنجان مشوي على الفحم'],['salad','طماطم وخيار وبصل'],
      ['warak','بالزيت والليمون'],['bread','من الفرن، طالع سخن']]}
  ];
  /* the wheel (assets/wheel.js) is the photo front end now; the rail build stays
     for any page that still carries #rail. */
  if (rail) {
    var FEATURE = ['mixed','kebab','kofta','chicken'];
    var big = D[FEATURE[0]];
    var bigHTML = big ? '<button class="rail__hero" data-dish="'+FEATURE[0]+'" aria-label="'+big.name+'">'+
        '<img src="img/wide-grill2.jpg" alt="'+big.alt+'" width="1600" height="685" loading="eager" decoding="async">'+
        '<span class="rail__cap"><span class="rail__name">'+big.name+'</span><span class="rail__price">'+big.price+'</span></span></button>' : '';
    var smallHTML = FEATURE.slice(1).map(function(id){
      var d = D[id]; if (!d) return '';
      return '<button class="rail__card" data-dish="'+id+'" aria-label="'+d.name+'">'+
        '<img src="img/d/'+id+'-2.jpg" alt="'+d.alt+'" width="640" height="400" loading="lazy" decoding="async">'+
        '<span class="rail__cap"><span class="rail__name">'+d.name+'</span><span class="rail__price">'+d.price+'</span></span></button>';
    }).join('');
    rail.innerHTML = bigHTML + '<div class="rail__row">' + smallHTML + '</div>';
  }
  function groupHTML(g){
    var rows = g.ids.map(function(p){
      var id=p[0], short=p[1], d=D[id]; if(!d) return '';
      return '<li class="row" data-dish="'+id+'" role="button" tabindex="0">'+
        '<span class="row__name">'+d.name+'</span><span class="row__price">'+d.price+'</span>'+
        '<span class="row__desc">'+short+'</span></li>';
    }).join('');
    return '<section class="g"><h3 class="g__head"><span class="g__title">'+g.title+'</span><span class="g__lat">'+g.lat+'</span></h3><ul class="rows">'+rows+'</ul></section>';
  }
  var NOTE = '<div class="g__note"><b>قبل ما تطلب</b><span>الأسعار بالجنيه، ومضاف عليها ١٢٪ خدمة</span><span>أقل أوردر ٣٠٠ جنيه · توصيل المعادي، دار السلام، وحدائق المعادي</span><span>الطلب على واتساب من ١ الضهر لحد ٢ بالليل</span></div>';
  groups.innerHTML =
    '<div class="gcol">' + groupHTML(GROUPS[0]) + groupHTML(GROUPS[1]) + '</div>' +
    '<div class="gcol">' + groupHTML(GROUPS[2]) + NOTE + '</div>';
})();
