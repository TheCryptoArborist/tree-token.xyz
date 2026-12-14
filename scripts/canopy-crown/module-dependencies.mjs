// Resolve webpack require calls by lexical symbol, not by minified spelling.
import ts from '../../vendor/arcade-events/node_modules/typescript/lib/typescript.js';
export function moduleDependencies(text){
 const name='/module.js',source=ts.createSourceFile(name,'const factory=('+text+');',ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 const host={getSourceFile:p=>p===name?source:undefined,getDefaultLibFileName:()=>'',writeFile(){},getCurrentDirectory:()=>'',getDirectories:()=>[],fileExists:p=>p===name,readFile:p=>p===name?source.text:undefined,getCanonicalFileName:p=>p,useCaseSensitiveFileNames:()=>true,getNewLine:()=> '\n'};
 const program=ts.createProgram([name],{allowJs:true,noLib:true,noResolve:true},host),checker=program.getTypeChecker();
 let fn=source.statements[0].declarationList.declarations[0].initializer;
 while(ts.isParenthesizedExpression(fn))fn=fn.expression;
 if(!ts.isArrowFunction(fn)&&!ts.isFunctionExpression(fn))throw Error('Module factory required');
 if(fn.parameters.length<3)return [];
 const parameter=fn.parameters[2].name;if(!ts.isIdentifier(parameter))throw Error('Require identifier required');
 const symbol=checker.getSymbolAtLocation(parameter),deps=new Set();
 function visit(node){
  if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&checker.getSymbolAtLocation(node.expression)===symbol){
   if(node.arguments.length!==1||!ts.isNumericLiteral(node.arguments[0]))throw Error('Dynamic webpack dependency');
   const id=Number(node.arguments[0].text);if(!Number.isSafeInteger(id))throw Error('Invalid module ID');deps.add(id);
  }
  ts.forEachChild(node,visit);
 }
 visit(fn.body);return [...deps];
}
