"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __asyncValues = (this && this.__asyncValues) || function (o) {
    if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
    var m = o[Symbol.asyncIterator], i;
    return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function () { return this; }, i);
    function verb(n) { i[n] = o[n] && function (v) { return new Promise(function (resolve, reject) { v = o[n](v), settle(resolve, reject, v.done, v.value); }); }; }
    function settle(resolve, reject, d, v) { Promise.resolve(v).then(function(v) { resolve({ value: v, done: d }); }, reject); }
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
var node_fs_1 = require("node:fs");
var node_path_1 = require("node:path");
var csv_parse_1 = require("csv-parse");
var client_dynamodb_1 = require("@aws-sdk/client-dynamodb");
var lib_dynamodb_1 = require("@aws-sdk/lib-dynamodb");
var product_mapper_1 = require("@/lib/csv/product-mapper");
if (typeof process.loadEnvFile === "function") {
    for (var _i = 0, _a = [".env.local", ".env"]; _i < _a.length; _i++) {
        var file = _a[_i];
        var fullPath = node_path_1.default.resolve(process.cwd(), file);
        if (node_fs_1.default.existsSync(fullPath))
            process.loadEnvFile(fullPath);
    }
}
var REGION = process.env.AWS_REGION ||
    process.env.NEXT_PUBLIC_AWS_REGION ||
    "ap-southeast-2";
var TABLE_NAME = process.env.DYNAMODB_PRODUCTS_TABLE || "crewbasket_products";
var BATCH_SIZE = 25;
var docClient = lib_dynamodb_1.DynamoDBDocumentClient.from(new client_dynamodb_1.DynamoDBClient({ region: REGION }), { marshallOptions: { removeUndefinedValues: true } });
function readProducts(csvPath, limit) {
    return __awaiter(this, void 0, void 0, function () {
        var products, stream, _a, stream_1, stream_1_1, row, doc, e_1_1;
        var _b, e_1, _c, _d;
        return __generator(this, function (_e) {
            switch (_e.label) {
                case 0:
                    products = new Map();
                    stream = node_fs_1.default.createReadStream(csvPath).pipe((0, csv_parse_1.parse)({
                        columns: true,
                        bom: true,
                        skip_empty_lines: true,
                        relax_quotes: true,
                        relax_column_count: true,
                        trim: true,
                    }));
                    _e.label = 1;
                case 1:
                    _e.trys.push([1, 6, 7, 12]);
                    _a = true, stream_1 = __asyncValues(stream);
                    _e.label = 2;
                case 2: return [4 /*yield*/, stream_1.next()];
                case 3:
                    if (!(stream_1_1 = _e.sent(), _b = stream_1_1.done, !_b)) return [3 /*break*/, 5];
                    _d = stream_1_1.value;
                    _a = false;
                    row = _d;
                    doc = (0, product_mapper_1.toProductDoc)(row);
                    if (!doc || products.has(doc.product_id))
                        return [3 /*break*/, 4];
                    products.set(doc.product_id, doc);
                    if (products.size >= limit) {
                        stream.destroy();
                        return [3 /*break*/, 5];
                    }
                    _e.label = 4;
                case 4:
                    _a = true;
                    return [3 /*break*/, 2];
                case 5: return [3 /*break*/, 12];
                case 6:
                    e_1_1 = _e.sent();
                    e_1 = { error: e_1_1 };
                    return [3 /*break*/, 12];
                case 7:
                    _e.trys.push([7, , 10, 11]);
                    if (!(!_a && !_b && (_c = stream_1.return))) return [3 /*break*/, 9];
                    return [4 /*yield*/, _c.call(stream_1)];
                case 8:
                    _e.sent();
                    _e.label = 9;
                case 9: return [3 /*break*/, 11];
                case 10:
                    if (e_1) throw e_1.error;
                    return [7 /*endfinally*/];
                case 11: return [7 /*endfinally*/];
                case 12: return [2 /*return*/, __spreadArray([], products.values(), true)];
            }
        });
    });
}
function main() {
    return __awaiter(this, void 0, void 0, function () {
        var _a, csvArg, nArg, flag, limit, dryRun, products, now, uploaded, i, chunk;
        var _b;
        var _c;
        return __generator(this, function (_d) {
            switch (_d.label) {
                case 0:
                    _a = process.argv, csvArg = _a[2], nArg = _a[3], flag = _a[4];
                    limit = Number(nArg);
                    dryRun = flag === "--dry-run";
                    if (!csvArg || !Number.isInteger(limit) || limit <= 0) {
                        console.error("Usage: npx tsx scripts/seed-products-dynamodb.ts <csv-path> <n> [--dry-run]");
                        process.exit(1);
                    }
                    return [4 /*yield*/, readProducts(node_path_1.default.resolve(csvArg), limit)];
                case 1:
                    products = _d.sent();
                    console.log("Loaded ".concat(products.length, " unique products from CSV."));
                    if (dryRun) {
                        console.log("Dry run sample item:", __assign({ PK: "PRODUCT#".concat((_c = products[0]) === null || _c === void 0 ? void 0 : _c.product_id), SK: "META" }, products[0]));
                        return [2 /*return*/];
                    }
                    now = new Date().toISOString();
                    uploaded = 0;
                    i = 0;
                    _d.label = 2;
                case 2:
                    if (!(i < products.length)) return [3 /*break*/, 5];
                    chunk = products.slice(i, i + BATCH_SIZE);
                    return [4 /*yield*/, docClient.send(new lib_dynamodb_1.BatchWriteCommand({
                            RequestItems: (_b = {},
                                _b[TABLE_NAME] = chunk.map(function (product) { return ({
                                    PutRequest: {
                                        Item: __assign(__assign({ PK: "PRODUCT#".concat(product.product_id), SK: "META" }, product), { updatedAt: now }),
                                    },
                                }); }),
                                _b),
                        }))];
                case 3:
                    _d.sent();
                    uploaded += chunk.length;
                    console.log("Uploaded ".concat(uploaded, "/").concat(products.length, " to ").concat(TABLE_NAME));
                    _d.label = 4;
                case 4:
                    i += BATCH_SIZE;
                    return [3 /*break*/, 2];
                case 5: return [2 /*return*/];
            }
        });
    });
}
main().catch(function (err) {
    console.error("DynamoDB seed failed:", err);
    process.exit(1);
});
