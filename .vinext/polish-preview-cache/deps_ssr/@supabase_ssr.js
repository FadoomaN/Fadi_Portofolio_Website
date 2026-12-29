import { r as __toESM, t as __commonJSMin } from "./chunk-CegL5Rro.js";
import { n as createClient } from "./dist-CcDXQ5od.js";
//#endregion
//#region node_modules/@supabase/ssr/dist/module/utils/helpers.js
var import_dist = /* @__PURE__ */ __toESM((/* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.parseCookie = parseCookie;
	exports.parse = parseCookie;
	exports.stringifyCookie = stringifyCookie;
	exports.stringifySetCookie = stringifySetCookie;
	exports.serialize = stringifySetCookie;
	exports.parseSetCookie = parseSetCookie;
	exports.stringifySetCookie = stringifySetCookie;
	exports.serialize = stringifySetCookie;
	/**
	* RegExp to match cookie-name in RFC 6265 sec 4.1.1
	* This refers out to the obsoleted definition of token in RFC 2616 sec 2.2
	* which has been replaced by the token definition in RFC 7230 appendix B.
	*
	* cookie-name       = token
	* token             = 1*tchar
	* tchar             = "!" / "#" / "$" / "%" / "&" / "'" /
	*                     "*" / "+" / "-" / "." / "^" / "_" /
	*                     "`" / "|" / "~" / DIGIT / ALPHA
	*
	* Note: Allowing more characters - https://github.com/jshttp/cookie/issues/191
	* Allow same range as cookie value, except `=`, which delimits end of name.
	*/
	var cookieNameRegExp = /^[\u0021-\u003A\u003C\u003E-\u007E]+$/;
	/**
	* RegExp to match cookie-value in RFC 6265 sec 4.1.1
	*
	* cookie-value      = *cookie-octet / ( DQUOTE *cookie-octet DQUOTE )
	* cookie-octet      = %x21 / %x23-2B / %x2D-3A / %x3C-5B / %x5D-7E
	*                     ; US-ASCII characters excluding CTLs,
	*                     ; whitespace DQUOTE, comma, semicolon,
	*                     ; and backslash
	*
	* Allowing more characters: https://github.com/jshttp/cookie/issues/191
	* Comma, backslash, and DQUOTE are not part of the parsing algorithm.
	*/
	var cookieValueRegExp = /^[\u0021-\u003A\u003C-\u007E]*$/;
	/**
	* RegExp to match domain-value in RFC 6265 sec 4.1.1
	*
	* domain-value      = <subdomain>
	*                     ; defined in [RFC1034], Section 3.5, as
	*                     ; enhanced by [RFC1123], Section 2.1
	* <subdomain>       = <label> | <subdomain> "." <label>
	* <label>           = <let-dig> [ [ <ldh-str> ] <let-dig> ]
	*                     Labels must be 63 characters or less.
	*                     'let-dig' not 'letter' in the first char, per RFC1123
	* <ldh-str>         = <let-dig-hyp> | <let-dig-hyp> <ldh-str>
	* <let-dig-hyp>     = <let-dig> | "-"
	* <let-dig>         = <letter> | <digit>
	* <letter>          = any one of the 52 alphabetic characters A through Z in
	*                     upper case and a through z in lower case
	* <digit>           = any one of the ten digits 0 through 9
	*
	* Keep support for leading dot: https://github.com/jshttp/cookie/issues/173
	*
	* > (Note that a leading %x2E ("."), if present, is ignored even though that
	* character is not permitted, but a trailing %x2E ("."), if present, will
	* cause the user agent to ignore the attribute.)
	*/
	var domainValueRegExp = /^([.]?[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)([.][a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
	/**
	* RegExp to match path-value in RFC 6265 sec 4.1.1
	*
	* path-value        = <any CHAR except CTLs or ";">
	* CHAR              = %x01-7F
	*                     ; defined in RFC 5234 appendix B.1
	*/
	var pathValueRegExp = /^[\u0020-\u003A\u003D-\u007E]*$/;
	/**
	* RegExp to match max-age-value in RFC 6265 sec 5.6.2
	*/
	var maxAgeRegExp = /^-?\d+$/;
	var __toString = Object.prototype.toString;
	var NullObject = /* @__PURE__ */ (() => {
		const C = function() {};
		C.prototype = Object.create(null);
		return C;
	})();
	/**
	* Parse a `Cookie` header.
	*
	* Parse the given cookie header string into an object
	* The object has the various cookies as keys(names) => values
	*/
	function parseCookie(str, options) {
		const obj = new NullObject();
		const len = str.length;
		if (len < 2) return obj;
		const dec = options?.decode || decode;
		let index = 0;
		do {
			const eqIdx = eqIndex(str, index, len);
			if (eqIdx === -1) break;
			const endIdx = endIndex(str, index, len);
			if (eqIdx > endIdx) {
				index = str.lastIndexOf(";", eqIdx - 1) + 1;
				continue;
			}
			const key = valueSlice(str, index, eqIdx);
			if (obj[key] === void 0) obj[key] = dec(valueSlice(str, eqIdx + 1, endIdx));
			index = endIdx + 1;
		} while (index < len);
		return obj;
	}
	/**
	* Stringifies an object into an HTTP `Cookie` header.
	*/
	function stringifyCookie(cookie, options) {
		const enc = options?.encode || encodeURIComponent;
		const cookieStrings = [];
		for (const name of Object.keys(cookie)) {
			const val = cookie[name];
			if (val === void 0) continue;
			if (!cookieNameRegExp.test(name)) throw new TypeError(`cookie name is invalid: ${name}`);
			const value = enc(val);
			if (!cookieValueRegExp.test(value)) throw new TypeError(`cookie val is invalid: ${val}`);
			cookieStrings.push(`${name}=${value}`);
		}
		return cookieStrings.join("; ");
	}
	function stringifySetCookie(_name, _val, _opts) {
		const cookie = typeof _name === "object" ? _name : {
			..._opts,
			name: _name,
			value: String(_val)
		};
		const enc = (typeof _val === "object" ? _val : _opts)?.encode || encodeURIComponent;
		if (!cookieNameRegExp.test(cookie.name)) throw new TypeError(`argument name is invalid: ${cookie.name}`);
		const value = cookie.value ? enc(cookie.value) : "";
		if (!cookieValueRegExp.test(value)) throw new TypeError(`argument val is invalid: ${cookie.value}`);
		let str = cookie.name + "=" + value;
		if (cookie.maxAge !== void 0) {
			if (!Number.isInteger(cookie.maxAge)) throw new TypeError(`option maxAge is invalid: ${cookie.maxAge}`);
			str += "; Max-Age=" + cookie.maxAge;
		}
		if (cookie.domain) {
			if (!domainValueRegExp.test(cookie.domain)) throw new TypeError(`option domain is invalid: ${cookie.domain}`);
			str += "; Domain=" + cookie.domain;
		}
		if (cookie.path) {
			if (!pathValueRegExp.test(cookie.path)) throw new TypeError(`option path is invalid: ${cookie.path}`);
			str += "; Path=" + cookie.path;
		}
		if (cookie.expires) {
			if (!isDate(cookie.expires) || !Number.isFinite(cookie.expires.valueOf())) throw new TypeError(`option expires is invalid: ${cookie.expires}`);
			str += "; Expires=" + cookie.expires.toUTCString();
		}
		if (cookie.httpOnly) str += "; HttpOnly";
		if (cookie.secure) str += "; Secure";
		if (cookie.partitioned) str += "; Partitioned";
		if (cookie.priority) switch (typeof cookie.priority === "string" ? cookie.priority.toLowerCase() : void 0) {
			case "low":
				str += "; Priority=Low";
				break;
			case "medium":
				str += "; Priority=Medium";
				break;
			case "high":
				str += "; Priority=High";
				break;
			default: throw new TypeError(`option priority is invalid: ${cookie.priority}`);
		}
		if (cookie.sameSite) switch (typeof cookie.sameSite === "string" ? cookie.sameSite.toLowerCase() : cookie.sameSite) {
			case true:
			case "strict":
				str += "; SameSite=Strict";
				break;
			case "lax":
				str += "; SameSite=Lax";
				break;
			case "none":
				str += "; SameSite=None";
				break;
			default: throw new TypeError(`option sameSite is invalid: ${cookie.sameSite}`);
		}
		return str;
	}
	/**
	* Deserialize a `Set-Cookie` header into an object.
	*
	* deserialize('foo=bar; httpOnly')
	*   => { name: 'foo', value: 'bar', httpOnly: true }
	*/
	function parseSetCookie(str, options) {
		const dec = options?.decode || decode;
		const len = str.length;
		const endIdx = endIndex(str, 0, len);
		const eqIdx = eqIndex(str, 0, endIdx);
		const setCookie = eqIdx === -1 ? {
			name: "",
			value: dec(valueSlice(str, 0, endIdx))
		} : {
			name: valueSlice(str, 0, eqIdx),
			value: dec(valueSlice(str, eqIdx + 1, endIdx))
		};
		let index = endIdx + 1;
		while (index < len) {
			const endIdx = endIndex(str, index, len);
			const eqIdx = eqIndex(str, index, endIdx);
			const attr = eqIdx === -1 ? valueSlice(str, index, endIdx) : valueSlice(str, index, eqIdx);
			const val = eqIdx === -1 ? void 0 : valueSlice(str, eqIdx + 1, endIdx);
			switch (attr.toLowerCase()) {
				case "httponly":
					setCookie.httpOnly = true;
					break;
				case "secure":
					setCookie.secure = true;
					break;
				case "partitioned":
					setCookie.partitioned = true;
					break;
				case "domain":
					setCookie.domain = val;
					break;
				case "path":
					setCookie.path = val;
					break;
				case "max-age":
					if (val && maxAgeRegExp.test(val)) setCookie.maxAge = Number(val);
					break;
				case "expires":
					if (!val) break;
					const date = new Date(val);
					if (Number.isFinite(date.valueOf())) setCookie.expires = date;
					break;
				case "priority":
					if (!val) break;
					const priority = val.toLowerCase();
					if (priority === "low" || priority === "medium" || priority === "high") setCookie.priority = priority;
					break;
				case "samesite":
					if (!val) break;
					const sameSite = val.toLowerCase();
					if (sameSite === "lax" || sameSite === "strict" || sameSite === "none") setCookie.sameSite = sameSite;
					break;
			}
			index = endIdx + 1;
		}
		return setCookie;
	}
	/**
	* Find the `;` character between `min` and `len` in str.
	*/
	function endIndex(str, min, len) {
		const index = str.indexOf(";", min);
		return index === -1 ? len : index;
	}
	/**
	* Find the `=` character between `min` and `max` in str.
	*/
	function eqIndex(str, min, max) {
		const index = str.indexOf("=", min);
		return index < max ? index : -1;
	}
	/**
	* Slice out a value between startPod to max.
	*/
	function valueSlice(str, min, max) {
		let start = min;
		let end = max;
		do {
			const code = str.charCodeAt(start);
			if (code !== 32 && code !== 9) break;
		} while (++start < end);
		while (end > start) {
			const code = str.charCodeAt(end - 1);
			if (code !== 32 && code !== 9) break;
			end--;
		}
		return str.slice(start, end);
	}
	/**
	* URL-decode string value. Optimized to skip native call when no %.
	*/
	function decode(str) {
		if (str.indexOf("%") === -1) return str;
		try {
			return decodeURIComponent(str);
		} catch (e) {
			return str;
		}
	}
	/**
	* Determine if value is a Date.
	*/
	function isDate(val) {
		return __toString.call(val) === "[object Date]";
	}
})))());
/**
* @deprecated Since v0.4.0: Please use {@link parseCookieHeader}. `parse` will
* not be available for import starting v1.0.0 of `@supabase/ssr`.
*/
var parse = import_dist.parse;
/**
* @deprecated Since v0.4.0: Please use {@link serializeCookieHeader}.
* `serialize` will not be available for import starting v1.0.0 of
* `@supabase/ssr`.
*/
var serialize = import_dist.serialize;
/**
* Parses the `Cookie` HTTP header into an array of cookie name-value objects.
*
* @param header The `Cookie` HTTP header. Decodes cookie names and values from
* URI encoding first.
*/
function parseCookieHeader(header) {
	const parsed = import_dist.parse(header);
	return Object.keys(parsed ?? {}).map((name) => ({
		name,
		value: parsed[name] ?? ""
	}));
}
/**
* Converts the arguments to a valid `Set-Cookie` header. Non US-ASCII chars
* and other forbidden cookie chars will be URI encoded.
*
* @param name Name of cookie.
* @param value Value of cookie.
*/
function serializeCookieHeader(name, value, options) {
	return import_dist.serialize(name, value, options);
}
function isBrowser() {
	return typeof window !== "undefined" && typeof window.document !== "undefined";
}
/**
* Returns a localStorage-like object that stores the key-value pairs in
* memory.
*/
function memoryLocalStorageAdapter(store = {}) {
	return {
		getItem: (key) => {
			return store[key] || null;
		},
		setItem: (key, value) => {
			store[key] = value;
		},
		removeItem: (key) => {
			delete store[key];
		}
	};
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/utils/constants.js
var DEFAULT_COOKIE_OPTIONS = {
	path: "/",
	sameSite: "lax",
	httpOnly: false,
	maxAge: 400 * 24 * 60 * 60
};
//#endregion
//#region node_modules/@supabase/ssr/dist/module/utils/chunker.js
var MAX_CHUNK_SIZE = 3180;
var CHUNK_LIKE_REGEX = /^(.*)[.](0|[1-9][0-9]*)$/;
function isChunkLike(cookieName, key) {
	if (cookieName === key) return true;
	const chunkLike = cookieName.match(CHUNK_LIKE_REGEX);
	if (chunkLike && chunkLike[1] === key) return true;
	return false;
}
/**
* create chunks from a string and return an array of object
*/
function createChunks(key, value, chunkSize) {
	const resolvedChunkSize = chunkSize ?? 3180;
	let encodedValue = encodeURIComponent(value);
	if (encodedValue.length <= resolvedChunkSize) return [{
		name: key,
		value
	}];
	const chunks = [];
	while (encodedValue.length > 0) {
		let encodedChunkHead = encodedValue.slice(0, resolvedChunkSize);
		const lastEscapePos = encodedChunkHead.lastIndexOf("%");
		if (lastEscapePos > resolvedChunkSize - 3) encodedChunkHead = encodedChunkHead.slice(0, lastEscapePos);
		let valueHead = "";
		while (encodedChunkHead.length > 0) try {
			valueHead = decodeURIComponent(encodedChunkHead);
			break;
		} catch (error) {
			if (error instanceof URIError && encodedChunkHead.at(-3) === "%" && encodedChunkHead.length > 3) encodedChunkHead = encodedChunkHead.slice(0, encodedChunkHead.length - 3);
			else throw error;
		}
		chunks.push(valueHead);
		encodedValue = encodedValue.slice(encodedChunkHead.length);
	}
	return chunks.map((value, i) => ({
		name: `${key}.${i}`,
		value
	}));
}
async function combineChunks(key, retrieveChunk) {
	const value = await retrieveChunk(key);
	if (value) return value;
	let values = [];
	for (let i = 0;; i++) {
		const chunk = await retrieveChunk(`${key}.${i}`);
		if (!chunk) break;
		values.push(chunk);
	}
	if (values.length > 0) return values.join("");
	return null;
}
async function deleteChunks(key, retrieveChunk, removeChunk) {
	if (await retrieveChunk(key)) await removeChunk(key);
	for (let i = 0;; i++) {
		const chunkName = `${key}.${i}`;
		if (!await retrieveChunk(chunkName)) break;
		await removeChunk(chunkName);
	}
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/utils/base64url.js
/**
* Avoid modifying this file. It's part of
* https://github.com/supabase-community/base64url-js.  Submit all fixes on
* that repo!
*/
/**
* An array of characters that encode 6 bits into a Base64-URL alphabet
* character.
*/
var TO_BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".split("");
/**
* An array of characters that can appear in a Base64-URL encoded string but
* should be ignored.
*/
var IGNORE_BASE64URL = " 	\n\r=".split("");
/**
* An array of 128 numbers that map a Base64-URL character to 6 bits, or if -2
* used to skip the character, or if -1 used to error out.
*/
var FROM_BASE64URL = (() => {
	const charMap = new Array(128);
	for (let i = 0; i < charMap.length; i += 1) charMap[i] = -1;
	for (let i = 0; i < IGNORE_BASE64URL.length; i += 1) charMap[IGNORE_BASE64URL[i].charCodeAt(0)] = -2;
	for (let i = 0; i < TO_BASE64URL.length; i += 1) charMap[TO_BASE64URL[i].charCodeAt(0)] = i;
	return charMap;
})();
/**
* Converts a JavaScript string (which may include any valid character) into a
* Base64-URL encoded string. The string is first encoded in UTF-8 which is
* then encoded as Base64-URL.
*
* @param str The string to convert.
*/
function stringToBase64URL(str) {
	const base64 = [];
	let queue = 0;
	let queuedBits = 0;
	const emitter = (byte) => {
		queue = queue << 8 | byte;
		queuedBits += 8;
		while (queuedBits >= 6) {
			const pos = queue >> queuedBits - 6 & 63;
			base64.push(TO_BASE64URL[pos]);
			queuedBits -= 6;
		}
	};
	stringToUTF8(str, emitter);
	if (queuedBits > 0) {
		queue = queue << 6 - queuedBits;
		queuedBits = 6;
		while (queuedBits >= 6) {
			const pos = queue >> queuedBits - 6 & 63;
			base64.push(TO_BASE64URL[pos]);
			queuedBits -= 6;
		}
	}
	return base64.join("");
}
/**
* Converts a Base64-URL encoded string into a JavaScript string. It is assumed
* that the underlying string has been encoded as UTF-8.
*
* @param str The Base64-URL encoded string.
*/
function stringFromBase64URL(str) {
	const conv = [];
	const emit = (codepoint) => {
		conv.push(String.fromCodePoint(codepoint));
	};
	const state = {
		utf8seq: 0,
		codepoint: 0
	};
	let queue = 0;
	let queuedBits = 0;
	for (let i = 0; i < str.length; i += 1) {
		const bits = FROM_BASE64URL[str.charCodeAt(i)];
		if (bits > -1) {
			queue = queue << 6 | bits;
			queuedBits += 6;
			while (queuedBits >= 8) {
				stringFromUTF8(queue >> queuedBits - 8 & 255, state, emit);
				queuedBits -= 8;
			}
		} else if (bits === -2) continue;
		else throw new Error(`Invalid Base64-URL character "${str.at(i)}" at position ${i}`);
	}
	return conv.join("");
}
/**
* Converts a Unicode codepoint to a multi-byte UTF-8 sequence.
*
* @param codepoint The Unicode codepoint.
* @param emit      Function which will be called for each UTF-8 byte that represents the codepoint.
*/
function codepointToUTF8(codepoint, emit) {
	if (codepoint <= 127) {
		emit(codepoint);
		return;
	} else if (codepoint <= 2047) {
		emit(192 | codepoint >> 6);
		emit(128 | codepoint & 63);
		return;
	} else if (codepoint <= 65535) {
		emit(224 | codepoint >> 12);
		emit(128 | codepoint >> 6 & 63);
		emit(128 | codepoint & 63);
		return;
	} else if (codepoint <= 1114111) {
		emit(240 | codepoint >> 18);
		emit(128 | codepoint >> 12 & 63);
		emit(128 | codepoint >> 6 & 63);
		emit(128 | codepoint & 63);
		return;
	}
	throw new Error(`Unrecognized Unicode codepoint: ${codepoint.toString(16)}`);
}
/**
* Converts a JavaScript string to a sequence of UTF-8 bytes.
*
* @param str  The string to convert to UTF-8.
* @param emit Function which will be called for each UTF-8 byte of the string.
*/
function stringToUTF8(str, emit) {
	for (let i = 0; i < str.length; i += 1) {
		let codepoint = str.charCodeAt(i);
		if (codepoint > 55295 && codepoint <= 56319) {
			const highSurrogate = (codepoint - 55296) * 1024 & 65535;
			codepoint = (str.charCodeAt(i + 1) - 56320 & 65535 | highSurrogate) + 65536;
			i += 1;
		}
		codepointToUTF8(codepoint, emit);
	}
}
/**
* Converts a UTF-8 byte to a Unicode codepoint.
*
* @param byte  The UTF-8 byte next in the sequence.
* @param state The shared state between consecutive UTF-8 bytes in the
*              sequence, an object with the shape `{ utf8seq: 0, codepoint: 0 }`.
* @param emit  Function which will be called for each codepoint.
*/
function stringFromUTF8(byte, state, emit) {
	if (state.utf8seq === 0) {
		if (byte <= 127) {
			emit(byte);
			return;
		}
		for (let leadingBit = 1; leadingBit < 6; leadingBit += 1) if ((byte >> 7 - leadingBit & 1) === 0) {
			state.utf8seq = leadingBit;
			break;
		}
		if (state.utf8seq === 2) state.codepoint = byte & 31;
		else if (state.utf8seq === 3) state.codepoint = byte & 15;
		else if (state.utf8seq === 4) state.codepoint = byte & 7;
		else throw new Error("Invalid UTF-8 sequence");
		state.utf8seq -= 1;
	} else if (state.utf8seq > 0) {
		if (byte <= 127) throw new Error("Invalid UTF-8 sequence");
		state.codepoint = state.codepoint << 6 | byte & 63;
		state.utf8seq -= 1;
		if (state.utf8seq === 0) emit(state.codepoint);
	}
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/cookies.js
var BASE64_PREFIX = "base64-";
/**
* Matches the storage key auth-js uses for a single in-flight PKCE flow's code
* verifier: `<storageKey>-flow-<flowId>-code-verifier`.
*
* The length bound mirrors auth-js's own flow id validation, so a storage key
* that happens to contain `-flow-` is not mistaken for a verifier slot.
*
* Deliberately does not match the two neighbouring keys:
* - `<storageKey>-code-verifier`, the fixed key written for every flow.
* - `<storageKey>-flows-code-verifier`, the index of pending flow ids. There is
*   no `-` after `flow` there, so the pattern cannot match it.
*/
var PKCE_VERIFIER_SLOT_KEY = /-flow-[A-Za-z0-9_-]{8,64}-code-verifier$/;
function isPkceVerifierSlotKey(key) {
	return PKCE_VERIFIER_SLOT_KEY.test(key);
}
var PKCE_FLOW_INDEX_SUFFIX = "-flows-code-verifier";
/**
* Matches auth-js's index of pending PKCE flow ids,
* `<storageKey>-flows-code-verifier`. Storage adapters cannot enumerate keys,
* so this entry is what makes the verifier slots discoverable for eviction and
* for teardown on sign-out.
*/
function isPkceFlowIndexKey(key) {
	return key.endsWith(PKCE_FLOW_INDEX_SUFFIX);
}
/**
* Decodes a chunked cookie value that may carry the `base64-` prefix written
* by this module. When the prefix is present, the underlying payload is always
* JSON encoded by auth-js (`setItemAsync` runs `JSON.stringify` on every
* write). If the decoded value cannot be parsed as JSON, the chunks are
* mismatched (e.g. a partial cookie write left the browser holding a mix of
* old and new generations) and we treat the entry as absent so the SDK does
* not propagate or re-save the corrupted payload.
*/
function decodeChunkedCookieValue(value) {
	if (!value.startsWith(BASE64_PREFIX)) return value;
	let decoded;
	try {
		decoded = stringFromBase64URL(value.substring(7));
	} catch (error) {
		console.warn("@supabase/ssr: could not base64url-decode chunked cookie value, treating as absent. Cookie chunks may have been written partially across responses.", error);
		return null;
	}
	try {
		JSON.parse(decoded);
	} catch {
		console.warn("@supabase/ssr: chunked cookie decoded to invalid JSON, treating as absent. This usually indicates that cookie chunks from different writes were combined (e.g. response committed before all Set-Cookie headers were sent).");
		return null;
	}
	return decoded;
}
/**
* Creates a storage client that handles cookies correctly for browser and
* server clients with or without properly provided cookie methods.
*
* @param options The options passed to createBrowserClient or createServer client.
*
* @param isServerClient Whether it's called from createServerClient.
*/
function createStorageFromOptions(options, isServerClient) {
	const cookies = options.cookies ?? null;
	const cookieEncoding = options.cookieEncoding;
	const setItems = {};
	const removedItems = {};
	let getAll;
	let setAll;
	const documentCookieGetAll = () => {
		const parsed = (0, import_dist.parse)(document.cookie);
		return Object.keys(parsed).map((name) => ({
			name,
			value: parsed[name] ?? ""
		}));
	};
	const documentCookieSetAll = (setCookies) => {
		setCookies.forEach(({ name, value, options }) => {
			document.cookie = (0, import_dist.serialize)(name, value, options);
		});
	};
	if (cookies) if ("get" in cookies) {
		const getWithHints = async (keyHints) => {
			const chunkNames = keyHints.flatMap((keyHint) => [keyHint, ...Array.from({ length: 5 }).map((_, i) => `${keyHint}.${i}`)]);
			const chunks = [];
			for (let i = 0; i < chunkNames.length; i += 1) {
				const value = await cookies.get(chunkNames[i]);
				if (!value && typeof value !== "string") continue;
				chunks.push({
					name: chunkNames[i],
					value
				});
			}
			return chunks;
		};
		getAll = async (keyHints) => await getWithHints(keyHints);
		if ("set" in cookies && "remove" in cookies) setAll = async (setCookies) => {
			for (let i = 0; i < setCookies.length; i += 1) {
				const { name, value, options } = setCookies[i];
				if (value) await cookies.set(name, value, options);
				else await cookies.remove(name, options);
			}
		};
		else if (isServerClient) setAll = async () => {
			console.warn("@supabase/ssr: createServerClient was configured without set and remove cookie methods, but the client needs to set cookies. This can lead to issues such as random logouts, early session termination or increased token refresh requests. If in NextJS, check your middleware.ts file, route handlers and server actions for correctness. Consider switching to the getAll and setAll cookie methods instead of get, set and remove which are deprecated and can be difficult to use correctly.");
		};
		else throw new Error("@supabase/ssr: createBrowserClient requires configuring a getAll and setAll cookie method (deprecated: alternatively both get, set and remove can be used)");
	} else if ("getAll" in cookies) {
		getAll = async () => await cookies.getAll();
		if ("setAll" in cookies) setAll = cookies.setAll;
		else if (isServerClient) setAll = async () => {
			console.warn("@supabase/ssr: createServerClient was configured without the setAll cookie method, but the client needs to set cookies. This can lead to issues such as random logouts, early session termination or increased token refresh requests. If in NextJS, check your middleware.ts file, route handlers and server actions for correctness.");
		};
		else throw new Error("@supabase/ssr: createBrowserClient requires configuring both getAll and setAll cookie methods (deprecated: alternatively both get, set and remove can be used)");
	} else if (!isServerClient && isBrowser()) {
		getAll = () => documentCookieGetAll();
		setAll = documentCookieSetAll;
	} else throw new Error(`@supabase/ssr: ${isServerClient ? "createServerClient" : "createBrowserClient"} requires configuring getAll and setAll cookie methods (deprecated: alternatively use get, set and remove).${isBrowser() ? " As this is called in a browser runtime, consider removing the cookies option object to use the document.cookie API automatically." : ""}`);
	else if (!isServerClient && isBrowser()) {
		getAll = () => documentCookieGetAll();
		setAll = documentCookieSetAll;
	} else if (isServerClient) throw new Error("@supabase/ssr: createServerClient must be initialized with cookie options that specify getAll and setAll functions (deprecated, not recommended: alternatively use get, set and remove)");
	else {
		getAll = () => {
			return [];
		};
		setAll = () => {
			throw new Error("@supabase/ssr: createBrowserClient in non-browser runtimes (including Next.js pre-rendering mode) was not initialized cookie options that specify getAll and setAll functions (deprecated: alternatively use get, set and remove), but they were needed");
		};
	}
	if (!isServerClient) return {
		getAll,
		setAll,
		setItems,
		removedItems,
		storage: {
			isServer: false,
			getItem: async (key) => {
				const allCookies = await getAll([key]);
				const chunkedCookie = await combineChunks(key, async (chunkName) => {
					const cookie = allCookies?.find(({ name }) => name === chunkName) || null;
					if (!cookie) return null;
					return cookie.value;
				});
				if (!chunkedCookie) return null;
				return decodeChunkedCookieValue(chunkedCookie);
			},
			setItem: async (key, value) => {
				const cookieNames = (await getAll([key]))?.map(({ name }) => name) || [];
				const removeCookies = new Set(cookieNames.filter((name) => isChunkLike(name, key)));
				let encoded = value;
				if (cookieEncoding === "base64url") encoded = BASE64_PREFIX + stringToBase64URL(value);
				const setCookies = createChunks(key, encoded);
				setCookies.forEach(({ name }) => {
					removeCookies.delete(name);
				});
				const removeCookieOptions = {
					...DEFAULT_COOKIE_OPTIONS,
					...options?.cookieOptions,
					maxAge: 0
				};
				const setCookieOptions = {
					...DEFAULT_COOKIE_OPTIONS,
					...options?.cookieOptions,
					maxAge: DEFAULT_COOKIE_OPTIONS.maxAge
				};
				delete removeCookieOptions.name;
				delete setCookieOptions.name;
				const hostOnlyRemoveOptions = removeCookieOptions.domain ? (() => {
					const { domain: _domain, ...rest } = removeCookieOptions;
					return rest;
				})() : null;
				const allToSet = [
					...hostOnlyRemoveOptions ? [...removeCookies].map((name) => ({
						name,
						value: "",
						options: hostOnlyRemoveOptions
					})) : [],
					...[...removeCookies].map((name) => ({
						name,
						value: "",
						options: removeCookieOptions
					})),
					...setCookies.map(({ name, value }) => ({
						name,
						value,
						options: setCookieOptions
					}))
				];
				if (allToSet.length > 0) await setAll(allToSet, {});
			},
			removeItem: async (key) => {
				const removeCookies = ((await getAll([key]))?.map(({ name }) => name) || []).filter((name) => isChunkLike(name, key));
				if (removeCookies.length === 0) return;
				const removeCookieOptions = {
					...DEFAULT_COOKIE_OPTIONS,
					...options?.cookieOptions,
					maxAge: 0
				};
				delete removeCookieOptions.name;
				const hostOnlyOptions = removeCookieOptions.domain ? (() => {
					const { domain: _domain, ...rest } = removeCookieOptions;
					return rest;
				})() : null;
				const toSet = [...hostOnlyOptions ? removeCookies.map((name) => ({
					name,
					value: "",
					options: hostOnlyOptions
				})) : [], ...removeCookies.map((name) => ({
					name,
					value: "",
					options: removeCookieOptions
				}))];
				await setAll(toSet, {});
			}
		}
	};
	return {
		getAll,
		setAll,
		setItems,
		removedItems,
		storage: {
			isServer: true,
			getItem: async (key) => {
				if (typeof setItems[key] === "string") return setItems[key];
				if (removedItems[key]) return null;
				const allCookies = await getAll([key]);
				const chunkedCookie = await combineChunks(key, async (chunkName) => {
					const cookie = allCookies?.find(({ name }) => name === chunkName) || null;
					if (!cookie) return null;
					return cookie.value;
				});
				if (!chunkedCookie) return null;
				if (typeof chunkedCookie !== "string") return chunkedCookie;
				return decodeChunkedCookieValue(chunkedCookie);
			},
			setItem: async (key, value) => {
				if (key.endsWith("-code-verifier")) await applyServerStorage({
					getAll,
					setAll,
					setItems: { [key]: value },
					removedItems: {}
				}, {
					cookieOptions: options?.cookieOptions ?? null,
					cookieEncoding
				});
				setItems[key] = value;
				delete removedItems[key];
			},
			removeItem: async (key) => {
				if (isPkceVerifierSlotKey(key) || isPkceFlowIndexKey(key)) await applyServerStorage({
					getAll,
					setAll,
					setItems: {},
					removedItems: { [key]: true }
				}, {
					cookieOptions: options?.cookieOptions ?? null,
					cookieEncoding
				});
				delete setItems[key];
				removedItems[key] = true;
			}
		}
	};
}
/**
* When createServerClient needs to apply the created storage to cookies, it
* should call this function which handles correcly setting cookies for stored
* and removed items in the storage.
*/
async function applyServerStorage({ getAll, setAll, setItems, removedItems }, options) {
	const cookieEncoding = options.cookieEncoding;
	const cookieOptions = options.cookieOptions ?? null;
	const allCookies = await getAll([...setItems ? Object.keys(setItems) : [], ...removedItems ? Object.keys(removedItems) : []]);
	const cookieNames = allCookies?.map(({ name }) => name) || [];
	const currentByName = new Map(allCookies?.map(({ name, value }) => [name, value]) || []);
	const removeCookies = Object.keys(removedItems).flatMap((itemName) => {
		return cookieNames.filter((name) => isChunkLike(name, itemName));
	});
	const setCookiesToWrite = Object.keys(setItems).flatMap((itemName) => {
		const removeExistingCookiesForItem = new Set(cookieNames.filter((name) => isChunkLike(name, itemName)));
		let encoded = setItems[itemName];
		if (cookieEncoding === "base64url") encoded = BASE64_PREFIX + stringToBase64URL(encoded);
		const chunks = createChunks(itemName, encoded);
		chunks.forEach((chunk) => {
			removeExistingCookiesForItem.delete(chunk.name);
		});
		removeCookies.push(...removeExistingCookiesForItem);
		return chunks;
	}).filter(({ name, value }) => currentByName.get(name) !== value);
	const removeCookiesToWrite = removeCookies.filter((name) => currentByName.has(name));
	const removeCookieOptions = {
		...DEFAULT_COOKIE_OPTIONS,
		...cookieOptions,
		maxAge: 0
	};
	const setCookieOptions = {
		...DEFAULT_COOKIE_OPTIONS,
		...cookieOptions,
		maxAge: DEFAULT_COOKIE_OPTIONS.maxAge
	};
	delete removeCookieOptions.name;
	delete setCookieOptions.name;
	const hostOnlyRemoveOptions = removeCookieOptions.domain && removeCookiesToWrite.length > 0 ? (() => {
		const { domain: _domain, ...rest } = removeCookieOptions;
		return rest;
	})() : null;
	if (removeCookiesToWrite.length === 0 && setCookiesToWrite.length === 0) return;
	await setAll([
		...hostOnlyRemoveOptions ? removeCookiesToWrite.map((name) => ({
			name,
			value: "",
			options: hostOnlyRemoveOptions
		})) : [],
		...removeCookiesToWrite.map((name) => ({
			name,
			value: "",
			options: removeCookieOptions
		})),
		...setCookiesToWrite.map(({ name, value }) => ({
			name,
			value,
			options: setCookieOptions
		}))
	], {
		"Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
		Expires: "0",
		Pragma: "no-cache"
	});
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/version.js
var VERSION = "0.12.5";
//#endregion
//#region node_modules/@supabase/ssr/dist/module/warnOnce.js
var warnedMessages = /* @__PURE__ */ new Set();
/**
* Logs a warning to the console only once per process for each distinct
* message. Used for configuration warnings that would otherwise fire on
* every client creation (e.g. once per server request).
*/
function warnOnce(message) {
	if (warnedMessages.has(message)) return;
	warnedMessages.add(message);
	console.warn(message);
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/warnDeprecatedPackage.js
var warned = false;
var DEPRECATED_PACKAGES = [
	"@supabase/auth-helpers-nextjs",
	"@supabase/auth-helpers-react",
	"@supabase/auth-helpers-remix",
	"@supabase/auth-helpers-sveltekit"
];
/**
* Emits a one-time console warning when the running app still declares one of
* the deprecated `@supabase/auth-helpers-*` packages, nudging consumers to
* migrate to `@supabase/ssr`. No-op outside Node-like runtimes.
*
* @category Deprecated
*/
function warnIfUsingDeprecatedAuthHelpersPackage() {
	if (warned) return;
	if (typeof process === "undefined" || !process.env?.npm_package_name) return;
	const packageName = process.env.npm_package_name;
	if (!DEPRECATED_PACKAGES.includes(packageName)) return;
	warned = true;
	console.warn(`
╔════════════════════════════════════════════════════════════════════════════╗
║ ⚠️  IMPORTANT: Package Consolidation Notice                                ║
║                                                                            ║
║ The ${packageName.padEnd(35)} package name is deprecated.  ║
║                                                                            ║
║ You are now using @supabase/ssr - a unified solution for all frameworks.  ║
║                                                                            ║
║ The auth-helpers packages have been consolidated into @supabase/ssr       ║
║ to provide better maintenance and consistent APIs across frameworks.      ║
║                                                                            ║
║ Please update your package.json to use @supabase/ssr directly:            ║
║   npm uninstall ${packageName.padEnd(42)} ║
║   npm install @supabase/ssr                                               ║
║                                                                            ║
║ For more information, visit:                                              ║
║ https://supabase.com/docs/guides/auth/server-side                         ║
╚════════════════════════════════════════════════════════════════════════════╝
    `);
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/createBrowserClient.js
var cachedBrowserClient;
function createBrowserClient(supabaseUrl, supabaseKey, options) {
	warnIfUsingDeprecatedAuthHelpersPackage();
	const shouldUseSingleton = options?.isSingleton === true || (!options || !("isSingleton" in options)) && isBrowser();
	if (shouldUseSingleton && cachedBrowserClient) return cachedBrowserClient;
	if (!supabaseUrl || !supabaseKey) throw new Error(`@supabase/ssr: Your project's URL and API key are required to create a Supabase client!\n\nCheck your Supabase project's API settings to find these values\n\nhttps://supabase.com/dashboard/project/_/settings/api`);
	if (options?.auth?.storage) warnOnce("@supabase/ssr: createBrowserClient always manages the session via cookies, so the `auth.storage` option you passed is ignored. If you don't need the session to be readable on the server, use @supabase/supabase-js's createClient directly with your own `storage` instead.");
	const { storage } = createStorageFromOptions({
		...options,
		cookieEncoding: options?.cookieEncoding ?? "base64url"
	}, false);
	const client = createClient(supabaseUrl, supabaseKey, {
		...options,
		global: {
			...options?.global,
			headers: {
				...options?.global?.headers,
				"X-Client-Info": `supabase-ssr/${VERSION} createBrowserClient`
			}
		},
		auth: {
			...options?.auth,
			...options?.cookieOptions?.name ? { storageKey: options.cookieOptions.name } : null,
			flowType: "pkce",
			autoRefreshToken: options?.auth?.autoRefreshToken ?? isBrowser(),
			detectSessionInUrl: options?.auth?.detectSessionInUrl ?? isBrowser(),
			persistSession: options?.auth?.persistSession ?? true,
			storage,
			...options?.cookies && "encode" in options.cookies && options.cookies.encode === "tokens-only" ? { userStorage: options?.auth?.userStorage ?? window.localStorage } : null
		}
	});
	if (shouldUseSingleton) cachedBrowserClient = client;
	return client;
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/createServerClient.js
function createServerClient(supabaseUrl, supabaseKey, options) {
	warnIfUsingDeprecatedAuthHelpersPackage();
	if (!supabaseUrl || !supabaseKey) throw new Error(`Your project's URL and Key are required to create a Supabase client!\n\nCheck your Supabase project's API settings to find these values\n\nhttps://supabase.com/dashboard/project/_/settings/api`);
	if (options?.auth?.storage) warnOnce("@supabase/ssr: createServerClient always manages the session via cookies, so the `auth.storage` option you passed is ignored. If you want to source the session from somewhere other than the request cookies, use @supabase/supabase-js's createClient directly with your own `storage` instead.");
	const { storage, getAll, setAll, setItems, removedItems } = createStorageFromOptions({
		...options,
		cookieEncoding: options?.cookieEncoding ?? "base64url"
	}, true);
	const client = createClient(supabaseUrl, supabaseKey, {
		...options,
		global: {
			...options?.global,
			headers: {
				...options?.global?.headers,
				"X-Client-Info": `supabase-ssr/${VERSION} createServerClient`
			}
		},
		auth: {
			...options?.cookieOptions?.name ? { storageKey: options.cookieOptions.name } : null,
			...options?.auth,
			flowType: "pkce",
			autoRefreshToken: false,
			detectSessionInUrl: false,
			persistSession: true,
			skipAutoInitialize: true,
			storage,
			...options?.cookies && "encode" in options.cookies && options.cookies.encode === "tokens-only" ? { userStorage: options?.auth?.userStorage ?? memoryLocalStorageAdapter() } : null
		}
	});
	client.auth.onAuthStateChange(async (event) => {
		if ((Object.keys(setItems).length > 0 || Object.keys(removedItems).length > 0) && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED" || event === "PASSWORD_RECOVERY" || event === "SIGNED_OUT" || event === "MFA_CHALLENGE_VERIFIED")) await applyServerStorage({
			getAll,
			setAll,
			setItems,
			removedItems
		}, {
			cookieOptions: options?.cookieOptions ?? null,
			cookieEncoding: options?.cookieEncoding ?? "base64url"
		});
	});
	return client;
}
//#endregion
//#region node_modules/@supabase/ssr/dist/module/clearAuthCookiesAtScopes.js
/**
* One-shot helper to clear Supabase auth cookies at one or more explicit
* scopes. Use after a deploy that changes cookie `Domain`, `Path`, or other
* scope-affecting options, to remove stale cookies that the runtime `signOut`
* cannot reach because they live at a different scope.
*
* The helper issues a `Set-Cookie` with `Max-Age=0` for every known chunk of
* the given `storageKey` at each scope. The browser silently ignores
* `Set-Cookie` attempts for scopes the current host doesn't own, so passing
* more scopes than necessary is safe — only the ones that actually held
* stale cookies will have any observable effect.
*
* For the common host-only -> parent-domain migration, this helper is not
* required: `signOut` already clears the host-only counterpart automatically
* when `cookieOptions.domain` is set on the current client.
*
* @example
*   // After migrating from `.foo.com` to `.bar.com`:
*   await clearAuthCookiesAtScopes({
*     getAll,
*     setAll,
*     storageKey: 'sb-<project-ref>-auth-token',
*     scopes: [{ domain: '.foo.com' }],
*   });
*
* @example
*   // Path migration from `/app` to `/`:
*   await clearAuthCookiesAtScopes({
*     getAll,
*     setAll,
*     storageKey: 'sb-<project-ref>-auth-token',
*     scopes: [{ path: '/app' }],
*   });
*
* @category Cookies
*/
async function clearAuthCookiesAtScopes(input) {
	const { getAll, setAll, storageKey, scopes } = input;
	if (scopes.length === 0) return;
	const chunkNames = (await getAll([storageKey]) ?? []).map(({ name }) => name).filter((name) => isChunkLike(name, storageKey));
	if (chunkNames.length === 0) return;
	await setAll(scopes.flatMap((scope) => {
		const cookieOptions = {
			...DEFAULT_COOKIE_OPTIONS,
			...scope,
			maxAge: 0
		};
		delete cookieOptions.name;
		return chunkNames.map((name) => ({
			name,
			value: "",
			options: cookieOptions
		}));
	}), {});
}
//#endregion
export { DEFAULT_COOKIE_OPTIONS, MAX_CHUNK_SIZE, clearAuthCookiesAtScopes, codepointToUTF8, combineChunks, createBrowserClient, createChunks, createServerClient, deleteChunks, isBrowser, isChunkLike, memoryLocalStorageAdapter, parse, parseCookieHeader, serialize, serializeCookieHeader, stringFromBase64URL, stringFromUTF8, stringToBase64URL, stringToUTF8, warnIfUsingDeprecatedAuthHelpersPackage };

//# sourceMappingURL=@supabase_ssr.js.map