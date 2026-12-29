function renderFeatures(container){
  for(const element of container.querySelectorAll(".simpli-feature")){
    const {type,heading,content,bg,text}=element.dataset;
    element.style.backgroundColor=bg;
    element.style.color=text;
    const wrapper=document.createElement("div");
    if(type==="announcement_bar"){wrapper.className="sf-announcement";wrapper.textContent=heading;}
    else if(type==="trust_badges" || type==="faq_accordion"){
      const faq=type==="faq_accordion";wrapper.className=faq?"sf-faq":"sf-trust";
      for(const item of (content||"").split("|")){
        const label=document.createElement(faq?"strong":"span");label.textContent=item;
        if(faq){const row=document.createElement("div");row.className="sf-faq-item";row.append(label);wrapper.append(row);}
        else wrapper.append(label);
      }
    }else continue;
    element.replaceChildren(wrapper);
  }
}
renderFeatures(document);
document.addEventListener("shopify:section:load",event=>renderFeatures(event.target));
