import { Diagnostic } from './language-service.js';
import { Program } from '../parser/types.js';
export declare function lintValidJavaScript(program: Program, source: string): Diagnostic[];
