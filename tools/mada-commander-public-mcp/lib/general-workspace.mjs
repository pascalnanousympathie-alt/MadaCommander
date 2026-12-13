import fs from "node:fs/promises";
import path from "node:path";
import {privateDirectory,RuntimeBlocked} from "./agent-runtime.mjs";

// One locally authorized general-purpose workspace can contain any number
// of unrelated projects and non-repository files. It is not the home folder.
// Never silently remap an existing alias or publish local absolute paths.
export async function prepareGeneralWorkspace(home,projects){
 if(typeof home!=="string"||!path.isAbsolute(home)||!Array.isArray(projects))throw new RuntimeBlocked("Invalid local workspace configuration.");
 const parent=await fs.realpath(home),root=path.join(parent,"MadaWorkspace");
 const matching=projects.filter(p=>p.projectId==="workspace");
 if(matching.length>1||matching.length===1&&path.resolve(matching[0].path)!==root)throw new RuntimeBlocked("Workspace alias already exists for another location. Preserve its mapping.");
 if(!matching.length&&projects.length>=40)throw new RuntimeBlocked("Agent alias capacity reached. Use an existing authorized workspace.");
 await privateDirectory(root);
 if(await fs.realpath(root)!==root)throw new RuntimeBlocked("General workspace must be an owned regular directory.");
 const project={projectId:"workspace",label:"General workspace",path:root};
 return {projects:matching.length?projects:[...projects,project],created:matching.length===0};
}
