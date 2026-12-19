const str=(maxLength,minLength=1)=>({type:"string",maxLength,minLength});
const num=(minimum,maximum)=>({type:"integer",minimum,maximum});
const session={sessionId:str(36,36)},viewport={width:num(240,1920),height:num(240,1200)};
const target={...session,selector:str(240)};
export const browserOperations={
 browser_preview_start:["Use mode probe for readiness, auto or headless for isolated local HTML (entryFile @demo runs the built-in sample). Visible and cloud require explicit approval and local configuration. They open only the selected public test site, never upload files. No mode keeps legacy local QA.",{directory:str(240),entryFile:str(240),...viewport,enableLocalJs:{type:"boolean"},mode:{type:"string",enum:["probe","headless","auto","visible","cloud"],minLength:4,maxLength:8},site:{type:"string",enum:["example","mada"],minLength:4,maxLength:7},confirmed:{type:"boolean"}},"external"],
 browser_preview_status:["Check an owned local viewport or query the title of the approved remote WebDriver session.",session],
 browser_preview_close:["Close an owned local browser or delete the approved remote WebDriver session.",session,"write"],
 browser_snapshot:["Read bounded local text and controls or only the approved remote page title.",session],
 browser_click:["Click an unambiguous visible nonsensitive button or local link using real browser mouse input in an owned preview.",target,"write"],
 browser_fill:["Fill a nonsensitive text input in an owned local QA preview and dispatch input/change events.",{...target,value:str(500,0)},"write"],
 browser_select:["Select an existing nonsensitive option in an owned local QA preview.",{...target,value:str(120)},"write"],
 browser_scroll:["Scroll an owned local QA viewport by bounded pixel offsets.",{...session,dx:num(-3000,3000),dy:num(-3000,3000)},"write"],
 browser_viewport:["Change the owned local QA browser viewport.",{...session,...viewport},"write"],
 browser_screenshot:["Capture only the owned local QA preview into a new workspace PNG; never capture the existing desktop or browser.",{...session,destination:str(240)},"write"],
 browser_console:["Inspect bounded browser warning/error counts without returning raw console values.",session],
 browser_network:["Inspect local snapshot resource outcomes and blocked external request counts without headers or credential values.",session],
 browser_accessibility:["Inspect bounded computed browser accessibility roles and names, excluding field values.",session],
 browser_responsive_test:["Measure layout overflow and image loading at phone, tablet and desktop viewports, then restore the original viewport.",session,"write"]
};

