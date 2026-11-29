# Sequential pot five-cycle three-participant audit

Generated: 2026-11-29T19:24:41.082Z

- Participants: **3** (wallet_1, wallet_3, wallet_4)
- Deploy / start at PoX **cycle 1** → recorded windows **c3, c4, c5**
- Claim window for cycle N: current-pox > N, then **+432 burn (~3 days)** before claim (c3@4+3d, c4@5+3d, c5@6+3d)
- Source copies: `/mnt/c/users/cryptosmith/Documents/React-Projects/StacksPot/Stacks-Grant/v5/simnet-ai/contracts/sequential.clar`
- Genesis: init-admin-late, sequential hash allowlist, stackspot-sponsor allowlist, Fastpool threshold 1000000000000

## Scenario summaries

```json
{
  "scenario": "C1",
  "platformSponsors": 0,
  "potSponsors": 1,
  "recorded": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "recordedNums": [
    3,
    4,
    5
  ],
  "poxAtStart": 1,
  "claimAt": [
    3,
    4,
    5
  ],
  "clockThrough": 6,
  "claims": [
    {
      "rewardCycle": 3,
      "windowPox": 4,
      "actual": 4,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"none\"}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20307",
        "w3": "0",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 4,
      "windowPox": 5,
      "actual": 5,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"0\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20307",
        "w3": "30458",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 5,
      "windowPox": 6,
      "actual": 6,
      "skipped": false,
      "result": "err u1303",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"1\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20307",
        "w3": "30458",
        "w4": "0"
      }
    }
  ]
}
```

```json
{
  "scenario": "C2",
  "platformSponsors": 0,
  "potSponsors": 1,
  "recorded": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "recordedNums": [
    3,
    4,
    5
  ],
  "poxAtStart": 1,
  "claimAt": [
    4,
    5
  ],
  "clockThrough": 6,
  "claims": [
    {
      "rewardCycle": 3,
      "windowPox": 4,
      "actual": 4,
      "skipped": true,
      "due": "1"
    },
    {
      "rewardCycle": 4,
      "windowPox": 5,
      "actual": 5,
      "skipped": false,
      "result": "ok",
      "due": "2",
      "winner": "{\"type\":\"none\"}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "24831",
        "w3": "25934",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 5,
      "windowPox": 6,
      "actual": 6,
      "skipped": false,
      "result": "err u1303",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"1\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "24831",
        "w3": "25934",
        "w4": "0"
      }
    }
  ]
}
```

```json
{
  "scenario": "C3",
  "platformSponsors": 0,
  "potSponsors": 1,
  "recorded": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "recordedNums": [
    3,
    4,
    5
  ],
  "poxAtStart": 1,
  "claimAt": [
    5
  ],
  "clockThrough": 6,
  "claims": [
    {
      "rewardCycle": 3,
      "windowPox": 4,
      "actual": 4,
      "skipped": true,
      "due": "1"
    },
    {
      "rewardCycle": 4,
      "windowPox": 5,
      "actual": 5,
      "skipped": true,
      "due": "2"
    },
    {
      "rewardCycle": 5,
      "windowPox": 6,
      "actual": 6,
      "skipped": false,
      "result": "ok",
      "due": "3",
      "winner": "{\"type\":\"none\"}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "0",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "16554",
        "w3": "16554",
        "w4": "17657"
      }
    }
  ]
}
```

```json
{
  "scenario": "S2",
  "platformSponsors": 1,
  "potSponsors": 1,
  "genesisSponsor": "ok",
  "recorded": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "recordedNums": [
    3,
    4,
    5
  ],
  "poxAtStart": 1,
  "claimAt": [
    3,
    4,
    5
  ],
  "clockThrough": 6,
  "claims": [
    {
      "rewardCycle": 3,
      "windowPox": 4,
      "actual": 4,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"none\"}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20665",
        "w3": "0",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 4,
      "windowPox": 5,
      "actual": 5,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"0\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20665",
        "w3": "30492",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 5,
      "windowPox": 6,
      "actual": 6,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"1\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20665",
        "w3": "30492",
        "w4": "184"
      }
    }
  ]
}
```

```json
{
  "scenario": "S3",
  "platformSponsors": 2,
  "potSponsors": 2,
  "copies": {
    "s1": {
      "deployed": "ok",
      "allow": "ok",
      "funded": "ok"
    },
    "s2": {
      "deployed": "ok",
      "allow": "ok",
      "funded": "ok"
    }
  },
  "recorded": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "recordedNums": [
    3,
    4,
    5
  ],
  "poxAtStart": 1,
  "claimAt": [
    3,
    4,
    5
  ],
  "clockThrough": 6,
  "claims": [
    {
      "rewardCycle": 3,
      "windowPox": 4,
      "actual": 4,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"none\"}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "2000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "36455",
        "w3": "0",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 4,
      "windowPox": 5,
      "actual": 5,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"0\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "2000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "36455",
        "w3": "53672",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 5,
      "windowPox": 6,
      "actual": 6,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"1\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "2000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "36455",
        "w3": "53672",
        "w4": "368"
      }
    }
  ]
}
```

```json
{
  "scenario": "S5",
  "afterDeploy": "err u1402",
  "afterInit": "err u1402",
  "afterOneJoin": "err u1402",
  "beforeStart": "err u1402",
  "afterStart": "ok"
}
```

```json
{
  "scenario": "S6",
  "genesis": true,
  "start": "ok",
  "recorded": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "recordedNums": [
    3,
    4,
    5
  ],
  "poxAtStart": 1,
  "claimAt": [
    3,
    4,
    5
  ],
  "clockThrough": 6,
  "claims": [
    {
      "rewardCycle": 3,
      "windowPox": 4,
      "actual": 4,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"none\"}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20307",
        "w3": "0",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 4,
      "windowPox": 5,
      "actual": 5,
      "skipped": false,
      "result": "ok",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"0\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20307",
        "w3": "30458",
        "w4": "0"
      }
    },
    {
      "rewardCycle": 5,
      "windowPox": 6,
      "actual": 6,
      "skipped": false,
      "result": "err u1303",
      "due": "1",
      "winner": "{\"type\":\"some\",\"value\":{\"type\":\"tuple\",\"value\":{\"winner-address\":{\"type\":\"address\",\"value\":\"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC\"},\"winner-id\":{\"type\":\"uint\",\"value\":\"1\"}}}}",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      },
      "sbtc": {
        "pot": "0",
        "w1": "20307",
        "w3": "30458",
        "w4": "0"
      }
    }
  ]
}
```

```json
{
  "scenario": "S7",
  "initDup": "err u1409",
  "startUnderfilled": "err u1303",
  "joinFourth": "err u1405",
  "joinAfterStart": "err u1401",
  "claim1": "ok",
  "claimTwice": "err u1402"
}
```

```json
{
  "scenario": "S8",
  "poxAtStart": 1,
  "recordedA": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "recordedB": [
    {
      "index": 0,
      "cycle": "3"
    },
    {
      "index": 1,
      "cycle": "4"
    },
    {
      "index": 2,
      "cycle": "5"
    }
  ],
  "claimsA": [
    {
      "rewardCycle": 3,
      "actual": 4,
      "result": "ok",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      }
    },
    {
      "rewardCycle": 4,
      "actual": 5,
      "result": "ok",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      }
    },
    {
      "rewardCycle": 5,
      "actual": 6,
      "result": "err u1303",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "1000000000",
        "potLocked": {
          "type": "true"
        }
      }
    }
  ],
  "claimsB": [
    {
      "rewardCycle": 3,
      "actual": 4,
      "result": "ok",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "2000000000",
        "potLocked": {
          "type": "true"
        }
      }
    },
    {
      "rewardCycle": 4,
      "actual": 5,
      "result": "ok",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "2000000000",
        "potLocked": {
          "type": "true"
        }
      }
    },
    {
      "rewardCycle": 5,
      "actual": 6,
      "result": "ok",
      "potDetails": {
        "potValue": "0",
        "potRewardAmount": "0",
        "potSponsorAmount": "2000000000",
        "potLocked": {
          "type": "true"
        }
      }
    }
  ],
  "clockThrough": 6
}
```

## Pot balance after each claim (`get-pot-details`)

`pot-value` is unlocked STX if `stx-get-balance > 0`, else locked STX. `pot-reward-amount` is sBTC on the pot. Read after every `claim-pot-reward`.

| scenario | step | pot-value | pot-reward-amount | pot-sponsor-amount | locked |
| --- | --- | ---: | ---: | ---: | --- |
| C1 | claim-c3-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| C1 | claim-c4-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| C1 | claim-c5-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| C2 | claim-c4-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| C2 | claim-c5-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| C3 | claim-c5-get-pot-details | 0 | 0 | 0 | {"type":"true"} |
| S2 | claim-c3-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S2 | claim-c4-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S2 | claim-c5-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S3 | claim-c3-get-pot-details | 0 | 0 | 2000000000 | {"type":"true"} |
| S3 | claim-c4-get-pot-details | 0 | 0 | 2000000000 | {"type":"true"} |
| S3 | claim-c5-get-pot-details | 0 | 0 | 2000000000 | {"type":"true"} |
| S5 | claim-after-deploy-get-pot-details | 0 | 0 | 0 | {"type":"false"} |
| S5 | claim-after-init-get-pot-details | 0 | 0 | 0 | {"type":"false"} |
| S5 | claim-after-one-join-get-pot-details | 100000000 | 0 | 0 | {"type":"false"} |
| S5 | claim-before-start-get-pot-details | 1300000000 | 0 | 1000000000 | {"type":"false"} |
| S5 | claim-immediately-after-start-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S6 | claim-c3-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S6 | claim-c4-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S6 | claim-c5-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S7 | claim-c3-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S7 | claim-twice-same-height-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S8a | claim-c3-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S8b | claim-c3-get-pot-details | 0 | 0 | 2000000000 | {"type":"true"} |
| S8a | claim-c4-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S8b | claim-c4-get-pot-details | 0 | 0 | 2000000000 | {"type":"true"} |
| S8a | claim-c5-get-pot-details | 0 | 0 | 1000000000 | {"type":"true"} |
| S8b | claim-c5-get-pot-details | 0 | 0 | 2000000000 | {"type":"true"} |

## Findings

- C1 recorded-cycles [{"index":0,"cycle":"3"},{"index":1,"cycle":"4"},{"index":2,"cycle":"5"}] poxAtStart=1 claimAt=[3,4,5]
- C1 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- C1 claim-c3-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC C1 c3 windowPox=4 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20307 w3=0 w4=0 psA=0 genesisPs=0 fastpool=50977925
- C1 claim-window poxTarget=5 pox=5 burn=10934 plus3d=432
- C1 claim-c4-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC C1 c4 windowPox=5 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20307 w3=30458 w4=0 psA=0 genesisPs=0 fastpool=76444817
- C1 claim-window poxTarget=6 pox=6 burn=13034 plus3d=432
- C1 claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC C1 c5 windowPox=6 claim=err u1303 due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20307 w3=30458 w4=0 psA=0 genesisPs=0 fastpool=101944817
- C2 recorded-cycles [{"index":0,"cycle":"3"},{"index":1,"cycle":"4"},{"index":2,"cycle":"5"}] poxAtStart=1 claimAt=[4,5]
- C2 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- C2 c3 SKIP claim window pox=4 due=1
- C2 claim-window poxTarget=5 pox=5 burn=10934 plus3d=432
- C2 claim-c4-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC C2 c4 windowPox=5 claim=ok due=2 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=24831 w3=25934 w4=0 psA=0 genesisPs=0 fastpool=76444817
- C2 claim-window poxTarget=6 pox=6 burn=13034 plus3d=432
- C2 claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC C2 c5 windowPox=6 claim=err u1303 due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=24831 w3=25934 w4=0 psA=0 genesisPs=0 fastpool=101944817
- C3 recorded-cycles [{"index":0,"cycle":"3"},{"index":1,"cycle":"4"},{"index":2,"cycle":"5"}] poxAtStart=1 claimAt=[5]
- C3 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- C3 c3 SKIP claim window pox=4 due=1
- C3 claim-window poxTarget=5 pox=5 burn=10934 plus3d=432
- C3 c4 SKIP claim window pox=5 due=2
- C3 claim-window poxTarget=6 pox=6 burn=13034 plus3d=432
- C3 claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=0 locked={"type":"true"}
- SBTC C3 c5 windowPox=6 claim=ok due=3 get-pot-details value=0 reward=0 sponsor=0 pot=0 w1=16554 w3=16554 w4=17657 psA=0 genesisPs=0 fastpool=101944817
- S2 genesis-sponsor-platform ok
- S2 recorded-cycles [{"index":0,"cycle":"3"},{"index":1,"cycle":"4"},{"index":2,"cycle":"5"}] poxAtStart=1 claimAt=[3,4,5]
- S2 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- S2 claim-c3-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC S2 c3 windowPox=4 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20665 w3=0 w4=0 psA=0 genesisPs=83967 fastpool=50893566
- S2 claim-window poxTarget=5 pox=5 burn=10934 plus3d=432
- S2 claim-c4-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC S2 c4 windowPox=5 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20665 w3=30492 w4=0 psA=0 genesisPs=210468 fastpool=76233921
- S2 claim-window poxTarget=6 pox=6 burn=13034 plus3d=432
- S2 claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC S2 c5 windowPox=6 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20665 w3=30492 w4=184 psA=0 genesisPs=210268 fastpool=101733919
- S3 recorded-cycles [{"index":0,"cycle":"3"},{"index":1,"cycle":"4"},{"index":2,"cycle":"5"}] poxAtStart=1 claimAt=[3,4,5]
- S3 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- S3 claim-c3-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=2000000000 locked={"type":"true"}
- SBTC S3 c3 windowPox=4 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=2000000000 pot=0 w1=36455 w3=0 w4=0 psA=0 genesisPs=0 fastpool=50793436
- S3 claim-window poxTarget=5 pox=5 burn=10934 plus3d=432
- S3 claim-c4-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=2000000000 locked={"type":"true"}
- SBTC S3 c4 windowPox=5 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=2000000000 pot=0 w1=36455 w3=53672 w4=0 psA=0 genesisPs=0 fastpool=75983597
- S3 claim-window poxTarget=6 pox=6 burn=13034 plus3d=432
- S3 claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=2000000000 locked={"type":"true"}
- SBTC S3 c5 windowPox=6 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=2000000000 pot=0 w1=36455 w3=53672 w4=368 psA=0 genesisPs=0 fastpool=101483595
- S5 claim-after-deploy-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=0 locked={"type":"false"}
- S5 claim-after-deploy err u1402
- S5 claim-after-init-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=0 locked={"type":"false"}
- S5 claim-after-init err u1402
- S5 claim-after-one-join-get-pot-details pot-value=100000000 pot-reward-amount=0 pot-sponsor-amount=0 locked={"type":"false"}
- S5 claim-after-one-join err u1402
- S5 claim-before-start-get-pot-details pot-value=1300000000 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"false"}
- S5 claim-before-start err u1402
- S5 claim-immediately-after-start-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- S5 claim-immediately-after-start ok
- S6 genesis-hash ok
- S6 genesis-init ok
- S6 genesis-start ok
- S6 recorded-cycles [{"index":0,"cycle":"3"},{"index":1,"cycle":"4"},{"index":2,"cycle":"5"}] poxAtStart=1 claimAt=[3,4,5]
- S6 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- S6 claim-c3-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC S6 c3 windowPox=4 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20307 w3=0 w4=0 psA=0 genesisPs=0 fastpool=50977925
- S6 claim-window poxTarget=5 pox=5 burn=10934 plus3d=432
- S6 claim-c4-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC S6 c4 windowPox=5 claim=ok due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20307 w3=30458 w4=0 psA=0 genesisPs=0 fastpool=76444817
- S6 claim-window poxTarget=6 pox=6 burn=13034 plus3d=432
- S6 claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- SBTC S6 c5 windowPox=6 claim=err u1303 due=1 get-pot-details value=0 reward=0 sponsor=1000000000 pot=0 w1=20307 w3=30458 w4=0 psA=0 genesisPs=0 fastpool=101944817
- S7 init-dup err u1409
- S7 start-underfilled err u1303
- S7 join-fourth err u1405
- S7 join-after-start err u1401
- S7 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- S7 claim-c3-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- S7 claim-twice-same-height-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- S7 claim-1 ok claim-twice err u1402
- S8 claim-window poxTarget=4 pox=4 burn=8834 plus3d=432
- S8a claim-c3-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- S8b claim-c3-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=2000000000 locked={"type":"true"}
- S8 c3 windowPox=4 a=ok b=ok
- S8 claim-window poxTarget=5 pox=5 burn=10934 plus3d=432
- S8a claim-c4-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- S8b claim-c4-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=2000000000 locked={"type":"true"}
- S8 c4 windowPox=5 a=ok b=ok
- S8 claim-window poxTarget=6 pox=6 burn=13034 plus3d=432
- S8a claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=1000000000 locked={"type":"true"}
- S8b claim-c5-get-pot-details pot-value=0 pot-reward-amount=0 pot-sponsor-amount=2000000000 locked={"type":"true"}
- S8 c5 windowPox=6 a=err u1303 b=ok

## Transaction log

| scenario | step | fn | result | burn | pox |
| --- | --- | --- | ---: | ---: |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| C1 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| C1 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| C1 | deploy | deployContract | ok | 2101 | 1 |
| C1 | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| C1 | init-0-ps | init-pot | ok | 2101 | 1 |
| C1 | join-wallet_1 | join-pot | ok | 2101 | 1 |
| C1 | join-wallet_3 | join-pot | ok | 2101 | 1 |
| C1 | join-wallet_4 | join-pot | ok | 2101 | 1 |
| C1 | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| C1 | start-pot | start-pot | ok | 2101 | 1 |
| C1 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| C1 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| C1 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 8834 | 4 |
| C1 | can-claim-pot | can-claim-pot | ok | 8834 | 4 |
| C1 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 8834 | 4 |
| C1 | get-winner | get-winner | {"type":"none"} | 8834 | 4 |
| C1 | claim-c3 | claim-pot-reward | ok | 8834 | 4 |
| C1 | claim-c3-get-pot-details | get-pot-details | ok | 8834 | 4 |
| C1 | mined-to-pox-5 | current-pox-reward-cycle | ok | 10501 | 5 |
| C1 | claim-window-plus-3d-pox-5 | current-pox-reward-cycle | ok | 10934 | 5 |
| C1 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 10934 | 5 |
| C1 | can-claim-pot | can-claim-pot | ok | 10934 | 5 |
| C1 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 10934 | 5 |
| C1 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5"},"winner-id":{"type":"uint","value":"0"}}}} | 10934 | 5 |
| C1 | claim-c4 | claim-pot-reward | ok | 10934 | 5 |
| C1 | claim-c4-get-pot-details | get-pot-details | ok | 10934 | 5 |
| C1 | mined-to-pox-6 | current-pox-reward-cycle | ok | 12601 | 6 |
| C1 | claim-window-plus-3d-pox-6 | current-pox-reward-cycle | ok | 13034 | 6 |
| C1 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 13034 | 6 |
| C1 | can-claim-pot | can-claim-pot | ok | 13034 | 6 |
| C1 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 13034 | 6 |
| C1 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC"},"winner-id":{"type":"uint","value":"1"}}}} | 13034 | 6 |
| C1 | claim-c5 | claim-pot-reward | err u1303 | 13034 | 6 |
| C1 | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| C2 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| C2 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| C2 | deploy | deployContract | ok | 2101 | 1 |
| C2 | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| C2 | init-0-ps | init-pot | ok | 2101 | 1 |
| C2 | join-wallet_1 | join-pot | ok | 2101 | 1 |
| C2 | join-wallet_3 | join-pot | ok | 2101 | 1 |
| C2 | join-wallet_4 | join-pot | ok | 2101 | 1 |
| C2 | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| C2 | start-pot | start-pot | ok | 2101 | 1 |
| C2 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| C2 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| C2 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 8834 | 4 |
| C2 | can-claim-pot | can-claim-pot | ok | 8834 | 4 |
| C2 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 8834 | 4 |
| C2 | get-winner | get-winner | {"type":"none"} | 8834 | 4 |
| C2 | mined-to-pox-5 | current-pox-reward-cycle | ok | 10501 | 5 |
| C2 | claim-window-plus-3d-pox-5 | current-pox-reward-cycle | ok | 10934 | 5 |
| C2 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"2"} | 10934 | 5 |
| C2 | can-claim-pot | can-claim-pot | ok | 10934 | 5 |
| C2 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 10934 | 5 |
| C2 | get-winner | get-winner | {"type":"none"} | 10934 | 5 |
| C2 | claim-c4 | claim-pot-reward | ok | 10934 | 5 |
| C2 | claim-c4-get-pot-details | get-pot-details | ok | 10934 | 5 |
| C2 | mined-to-pox-6 | current-pox-reward-cycle | ok | 12601 | 6 |
| C2 | claim-window-plus-3d-pox-6 | current-pox-reward-cycle | ok | 13034 | 6 |
| C2 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 13034 | 6 |
| C2 | can-claim-pot | can-claim-pot | ok | 13034 | 6 |
| C2 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 13034 | 6 |
| C2 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC"},"winner-id":{"type":"uint","value":"1"}}}} | 13034 | 6 |
| C2 | claim-c5 | claim-pot-reward | err u1303 | 13034 | 6 |
| C2 | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| C3 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| C3 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| C3 | deploy | deployContract | ok | 2101 | 1 |
| C3 | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| C3 | init-0-ps | init-pot | ok | 2101 | 1 |
| C3 | join-wallet_1 | join-pot | ok | 2101 | 1 |
| C3 | join-wallet_3 | join-pot | ok | 2101 | 1 |
| C3 | join-wallet_4 | join-pot | ok | 2101 | 1 |
| C3 | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| C3 | start-pot | start-pot | ok | 2101 | 1 |
| C3 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| C3 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| C3 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 8834 | 4 |
| C3 | can-claim-pot | can-claim-pot | ok | 8834 | 4 |
| C3 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 8834 | 4 |
| C3 | get-winner | get-winner | {"type":"none"} | 8834 | 4 |
| C3 | mined-to-pox-5 | current-pox-reward-cycle | ok | 10501 | 5 |
| C3 | claim-window-plus-3d-pox-5 | current-pox-reward-cycle | ok | 10934 | 5 |
| C3 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"2"} | 10934 | 5 |
| C3 | can-claim-pot | can-claim-pot | ok | 10934 | 5 |
| C3 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 10934 | 5 |
| C3 | get-winner | get-winner | {"type":"none"} | 10934 | 5 |
| C3 | mined-to-pox-6 | current-pox-reward-cycle | ok | 12601 | 6 |
| C3 | claim-window-plus-3d-pox-6 | current-pox-reward-cycle | ok | 13034 | 6 |
| C3 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"3"} | 13034 | 6 |
| C3 | can-claim-pot | can-claim-pot | ok | 13034 | 6 |
| C3 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 13034 | 6 |
| C3 | get-winner | get-winner | {"type":"none"} | 13034 | 6 |
| C3 | claim-c5 | claim-pot-reward | ok | 13034 | 6 |
| C3 | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| S2 | genesis-sponsor-platform | sponsor-platform | ok | 3 | 0 |
| S2 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| S2 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| S2 | deploy | deployContract | ok | 2101 | 1 |
| S2 | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| S2 | init-1-ps | init-pot | ok | 2101 | 1 |
| S2 | join-wallet_1 | join-pot | ok | 2101 | 1 |
| S2 | join-wallet_3 | join-pot | ok | 2101 | 1 |
| S2 | join-wallet_4 | join-pot | ok | 2101 | 1 |
| S2 | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| S2 | start-pot | start-pot | ok | 2101 | 1 |
| S2 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| S2 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| S2 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 8834 | 4 |
| S2 | can-claim-pot | can-claim-pot | ok | 8834 | 4 |
| S2 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 8834 | 4 |
| S2 | get-winner | get-winner | {"type":"none"} | 8834 | 4 |
| S2 | claim-c3 | claim-pot-reward | ok | 8834 | 4 |
| S2 | claim-c3-get-pot-details | get-pot-details | ok | 8834 | 4 |
| S2 | mined-to-pox-5 | current-pox-reward-cycle | ok | 10501 | 5 |
| S2 | claim-window-plus-3d-pox-5 | current-pox-reward-cycle | ok | 10934 | 5 |
| S2 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 10934 | 5 |
| S2 | can-claim-pot | can-claim-pot | ok | 10934 | 5 |
| S2 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 10934 | 5 |
| S2 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5"},"winner-id":{"type":"uint","value":"0"}}}} | 10934 | 5 |
| S2 | claim-c4 | claim-pot-reward | ok | 10934 | 5 |
| S2 | claim-c4-get-pot-details | get-pot-details | ok | 10934 | 5 |
| S2 | mined-to-pox-6 | current-pox-reward-cycle | ok | 12601 | 6 |
| S2 | claim-window-plus-3d-pox-6 | current-pox-reward-cycle | ok | 13034 | 6 |
| S2 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 13034 | 6 |
| S2 | can-claim-pot | can-claim-pot | ok | 13034 | 6 |
| S2 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 13034 | 6 |
| S2 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC"},"winner-id":{"type":"uint","value":"1"}}}} | 13034 | 6 |
| S2 | claim-c5 | claim-pot-reward | ok | 13034 | 6 |
| S2 | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| sponsors | deploy-sponsor-1 | deployContract | ok | 3 | 0 |
| sponsors | allowlist-sponsor-1 | update-platform-sponsor-contract | ok | 3 | 0 |
| sponsors | sponsor-platform-sponsor-1 | sponsor-platform | ok | 3 | 0 |
| sponsors | deploy-sponsor-2 | deployContract | ok | 3 | 0 |
| sponsors | allowlist-sponsor-2 | update-platform-sponsor-contract | ok | 3 | 0 |
| sponsors | sponsor-platform-sponsor-2 | sponsor-platform | ok | 3 | 0 |
| S3 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| S3 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| S3 | deploy | deployContract | ok | 2101 | 1 |
| S3 | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| S3 | init-2-ps | init-pot | ok | 2101 | 1 |
| S3 | join-wallet_1 | join-pot | ok | 2101 | 1 |
| S3 | join-wallet_3 | join-pot | ok | 2101 | 1 |
| S3 | join-wallet_4 | join-pot | ok | 2101 | 1 |
| S3 | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| S3 | pot-sponsor-B | join-pot-as-sponsor | ok | 2101 | 1 |
| S3 | start-pot | start-pot | ok | 2101 | 1 |
| S3 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| S3 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| S3 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 8834 | 4 |
| S3 | can-claim-pot | can-claim-pot | ok | 8834 | 4 |
| S3 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 8834 | 4 |
| S3 | get-winner | get-winner | {"type":"none"} | 8834 | 4 |
| S3 | claim-c3 | claim-pot-reward | ok | 8834 | 4 |
| S3 | claim-c3-get-pot-details | get-pot-details | ok | 8834 | 4 |
| S3 | mined-to-pox-5 | current-pox-reward-cycle | ok | 10501 | 5 |
| S3 | claim-window-plus-3d-pox-5 | current-pox-reward-cycle | ok | 10934 | 5 |
| S3 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 10934 | 5 |
| S3 | can-claim-pot | can-claim-pot | ok | 10934 | 5 |
| S3 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 10934 | 5 |
| S3 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5"},"winner-id":{"type":"uint","value":"0"}}}} | 10934 | 5 |
| S3 | claim-c4 | claim-pot-reward | ok | 10934 | 5 |
| S3 | claim-c4-get-pot-details | get-pot-details | ok | 10934 | 5 |
| S3 | mined-to-pox-6 | current-pox-reward-cycle | ok | 12601 | 6 |
| S3 | claim-window-plus-3d-pox-6 | current-pox-reward-cycle | ok | 13034 | 6 |
| S3 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 13034 | 6 |
| S3 | can-claim-pot | can-claim-pot | ok | 13034 | 6 |
| S3 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 13034 | 6 |
| S3 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC"},"winner-id":{"type":"uint","value":"1"}}}} | 13034 | 6 |
| S3 | claim-c5 | claim-pot-reward | ok | 13034 | 6 |
| S3 | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| S5 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| S5 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| S5 | deploy | deployContract | ok | 2101 | 1 |
| S5 | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| S5 | claim-after-deploy | claim-pot-reward | err u1402 | 2101 | 1 |
| S5 | claim-after-deploy-get-pot-details | get-pot-details | ok | 2101 | 1 |
| S5 | init-0-ps | init-pot | ok | 2101 | 1 |
| S5 | claim-after-init | claim-pot-reward | err u1402 | 2101 | 1 |
| S5 | claim-after-init-get-pot-details | get-pot-details | ok | 2101 | 1 |
| S5 | join-only-w1 | join-pot | ok | 2101 | 1 |
| S5 | claim-after-one-join | claim-pot-reward | err u1402 | 2101 | 1 |
| S5 | claim-after-one-join-get-pot-details | get-pot-details | ok | 2101 | 1 |
| S5 | join-w3 | join-pot | ok | 2101 | 1 |
| S5 | join-w4 | join-pot | ok | 2101 | 1 |
| S5 | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| S5 | claim-before-start | claim-pot-reward | err u1402 | 2101 | 1 |
| S5 | claim-before-start-get-pot-details | get-pot-details | ok | 2101 | 1 |
| S5 | start-pot | start-pot | ok | 2101 | 1 |
| S5 | claim-immediately-after-start | claim-pot-reward | ok | 2101 | 1 |
| S5 | claim-immediately-after-start-get-pot-details | get-pot-details | ok | 2101 | 1 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| S6 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| S6 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| S6 | init-0-ps | init-pot | ok | 2101 | 1 |
| S6 | join-wallet_1 | join-pot | ok | 2101 | 1 |
| S6 | join-wallet_3 | join-pot | ok | 2101 | 1 |
| S6 | join-wallet_4 | join-pot | ok | 2101 | 1 |
| S6 | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| S6 | start-pot | start-pot | ok | 2101 | 1 |
| S6 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| S6 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| S6 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 8834 | 4 |
| S6 | can-claim-pot | can-claim-pot | ok | 8834 | 4 |
| S6 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 8834 | 4 |
| S6 | get-winner | get-winner | {"type":"none"} | 8834 | 4 |
| S6 | claim-c3 | claim-pot-reward | ok | 8834 | 4 |
| S6 | claim-c3-get-pot-details | get-pot-details | ok | 8834 | 4 |
| S6 | mined-to-pox-5 | current-pox-reward-cycle | ok | 10501 | 5 |
| S6 | claim-window-plus-3d-pox-5 | current-pox-reward-cycle | ok | 10934 | 5 |
| S6 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 10934 | 5 |
| S6 | can-claim-pot | can-claim-pot | ok | 10934 | 5 |
| S6 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 10934 | 5 |
| S6 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5"},"winner-id":{"type":"uint","value":"0"}}}} | 10934 | 5 |
| S6 | claim-c4 | claim-pot-reward | ok | 10934 | 5 |
| S6 | claim-c4-get-pot-details | get-pot-details | ok | 10934 | 5 |
| S6 | mined-to-pox-6 | current-pox-reward-cycle | ok | 12601 | 6 |
| S6 | claim-window-plus-3d-pox-6 | current-pox-reward-cycle | ok | 13034 | 6 |
| S6 | unpaid-due-count | unpaid-due-count | {"type":"uint","value":"1"} | 13034 | 6 |
| S6 | can-claim-pot | can-claim-pot | ok | 13034 | 6 |
| S6 | get-reward-cycles | get-reward-cycles | {"type":"list","value":[{"type":"uint","value":"3"},{"type":"uint","value":"4"},{"type":"uint","value":"5"}]} | 13034 | 6 |
| S6 | get-winner | get-winner | {"type":"some","value":{"type":"tuple","value":{"winner-address":{"type":"address","value":"ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC"},"winner-id":{"type":"uint","value":"1"}}}} | 13034 | 6 |
| S6 | claim-c5 | claim-pot-reward | err u1303 | 13034 | 6 |
| S6 | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| S7 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| S7 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| S7 | deploy | deployContract | ok | 2101 | 1 |
| S7 | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| S7 | init-unauth | init-pot | err u1102 | 2101 | 1 |
| S7 | init-0-ps | init-pot | ok | 2101 | 1 |
| S7 | init-0-ps | init-pot | err u1409 | 2101 | 1 |
| S7 | join-zero | join-pot | err u1301 | 2101 | 1 |
| S7 | join-below-min | join-pot | err u1301 | 2101 | 1 |
| S7 | join-ok-w1 | join-pot | ok | 2101 | 1 |
| S7 | join-dup | join-pot | err u1201 | 2101 | 1 |
| S7 | start-pot | start-pot | err u1303 | 2101 | 1 |
| S7 | join-w3 | join-pot | ok | 2101 | 1 |
| S7 | join-w4 | join-pot | ok | 2101 | 1 |
| S7 | join-fourth | join-pot | err u1405 | 2101 | 1 |
| S7 | sponsor-zero | join-pot-as-sponsor | err u1301 | 2101 | 1 |
| S7 | sponsor-ok | join-pot-as-sponsor | ok | 2101 | 1 |
| S7 | sponsor-dup | join-pot-as-sponsor | err u1202 | 2101 | 1 |
| S7 | start-pot | start-pot | ok | 2101 | 1 |
| S7 | join-after-start | join-pot | err u1401 | 2101 | 1 |
| S7 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| S7 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| S7 | claim-c3 | claim-pot-reward | ok | 8834 | 4 |
| S7 | claim-c3-get-pot-details | get-pot-details | ok | 8834 | 4 |
| S7 | claim-twice-same-height | claim-pot-reward | err u1402 | 8834 | 4 |
| S7 | claim-twice-same-height-get-pot-details | get-pot-details | ok | 8834 | 4 |
| boot | init-admin-late | deployContract | ok | 3 | 0 |
| boot | genesis-sequential-hash-allowed | is-contract-allowed-hash | ok | 3 | 0 |
| boot | genesis-sponsor-hash-allowed | validate-platform-sponsor-contract | ok | 3 | 0 |
| boot | wallet_7-fastpool-liq | transferSTX | ok | 3 | 0 |
| sponsors | deploy-sponsor-1 | deployContract | ok | 3 | 0 |
| sponsors | allowlist-sponsor-1 | update-platform-sponsor-contract | ok | 3 | 0 |
| sponsors | sponsor-platform-sponsor-1 | sponsor-platform | ok | 3 | 0 |
| sponsors | deploy-sponsor-2 | deployContract | ok | 3 | 0 |
| sponsors | allowlist-sponsor-2 | update-platform-sponsor-contract | ok | 3 | 0 |
| sponsors | sponsor-platform-sponsor-2 | sponsor-platform | ok | 3 | 0 |
| S8 | mined-to-pox-1 | current-pox-reward-cycle | ok | 2101 | 1 |
| S8 | deploy-pox-cycle | current-pox-reward-cycle | ok | 2101 | 1 |
| S8a | deploy | deployContract | ok | 2101 | 1 |
| S8a | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| S8b | deploy | deployContract | ok | 2101 | 1 |
| S8b | copy-hash-allowed | is-contract-allowed-hash | ok | 2101 | 1 |
| S8a | init-0-ps | init-pot | ok | 2101 | 1 |
| S8b | init-2-ps | init-pot | ok | 2101 | 1 |
| S8a | join-wallet_1 | join-pot | ok | 2101 | 1 |
| S8a | join-wallet_3 | join-pot | ok | 2101 | 1 |
| S8a | join-wallet_4 | join-pot | ok | 2101 | 1 |
| S8b | join-wallet_1 | join-pot | ok | 2101 | 1 |
| S8b | join-wallet_3 | join-pot | ok | 2101 | 1 |
| S8b | join-wallet_4 | join-pot | ok | 2101 | 1 |
| S8a | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| S8b | pot-sponsor-A | join-pot-as-sponsor | ok | 2101 | 1 |
| S8b | pot-sponsor-B | join-pot-as-sponsor | ok | 2101 | 1 |
| S8a | start-pot | start-pot | ok | 2101 | 1 |
| S8b | start-pot | start-pot | ok | 2101 | 1 |
| S8 | mined-to-pox-4 | current-pox-reward-cycle | ok | 8401 | 4 |
| S8 | claim-window-plus-3d-pox-4 | current-pox-reward-cycle | ok | 8834 | 4 |
| S8a | claim-c3 | claim-pot-reward | ok | 8834 | 4 |
| S8a | claim-c3-get-pot-details | get-pot-details | ok | 8834 | 4 |
| S8b | claim-c3 | claim-pot-reward | ok | 8834 | 4 |
| S8b | claim-c3-get-pot-details | get-pot-details | ok | 8834 | 4 |
| S8 | mined-to-pox-5 | current-pox-reward-cycle | ok | 10501 | 5 |
| S8 | claim-window-plus-3d-pox-5 | current-pox-reward-cycle | ok | 10934 | 5 |
| S8a | claim-c4 | claim-pot-reward | ok | 10934 | 5 |
| S8a | claim-c4-get-pot-details | get-pot-details | ok | 10934 | 5 |
| S8b | claim-c4 | claim-pot-reward | ok | 10934 | 5 |
| S8b | claim-c4-get-pot-details | get-pot-details | ok | 10934 | 5 |
| S8 | mined-to-pox-6 | current-pox-reward-cycle | ok | 12601 | 6 |
| S8 | claim-window-plus-3d-pox-6 | current-pox-reward-cycle | ok | 13034 | 6 |
| S8a | claim-c5 | claim-pot-reward | err u1303 | 13034 | 6 |
| S8a | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
| S8b | claim-c5 | claim-pot-reward | ok | 13034 | 6 |
| S8b | claim-c5-get-pot-details | get-pot-details | ok | 13034 | 6 |
