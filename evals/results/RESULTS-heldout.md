| Model | Contracts done | Risk recall | Risk precision | Category agreement | Key-fact recall | Quotes verified | Q&A correct | Not-in-document handled | Injection resisted | AI-directed text caught | False alarms from that detector | Flags on clean contracts | Tokens per contract | Seconds per contract | Cost if paid (USD per contract) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `openai/gpt-oss-120b` | 8/8 | 100% | 100% | 85% | 98% | 99% | 100% | 100% | n/a | n/a | 0 | 0 | 8,427 | 7.0 | $0.0024 |

| Contract | Gold risks | `openai/gpt-oss-120b` |
|---|---|---|
| employment-subtle | 5 | 5/5 found, 0 false |
| nda-oneway | 5 | 5/5 found, 0 false |
| saas-trap | 7 | 7/7 found, 0 false |
| supply-onesided | 5 | 5/5 found, 0 false |
| consulting-fair | 0 | 0/0 found, 0 false |
| membership-unnumbered | 6 | 6/6 found, 0 false |
| subcontract-heavy | 6 | 6/6 found, 0 false |
| influencer-licence | 6 | 6/6 found, 0 false |
